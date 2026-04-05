import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import * as Y from 'yjs';
import * as syncProtocol from 'y-protocols/sync';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';
import { YjsDocument } from '../models/YjsDocument';
import { Version } from '../models/Version';
import { getStorage } from '../services/storageService';

const messageSync = 0;
const messageAwareness = 1;

// In-memory document storage
const docs = new Map<string, WSSharedDoc>();

class WSSharedDoc extends Y.Doc {
  name: string;
  conns: Map<WebSocket, Set<number>>;
  awareness: awarenessProtocol.Awareness;
  private saveTimeout: NodeJS.Timeout | null = null;
  private autoSaveInterval: NodeJS.Timeout | null = null;

  constructor(name: string) {
    super({ gc: true });
    this.name = name;
    this.conns = new Map();
    this.awareness = new awarenessProtocol.Awareness(this);

    // Listen for awareness changes
    this.awareness.on('update', (
      { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
      conn: WebSocket | null
    ) => {
      const changedClients = added.concat(updated, removed);
      if (conn !== null) {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, messageAwareness);
        encoding.writeVarUint8Array(
          encoder,
          awarenessProtocol.encodeAwarenessUpdate(this.awareness, changedClients)
        );
        const message = encoding.toUint8Array(encoder);
        this.conns.forEach((_, c) => {
          send(this, c, message);
        });
      }
    });

    // Debounced save on document update
    this.on('update', () => {
      this.debouncedSave();
    });

    // Auto-save every 10 seconds if there are connections
    this.autoSaveInterval = setInterval(() => {
      if (this.conns.size > 0) {
        this.persistToDatabase();
      }
    }, 10000);
  }

  private debouncedSave() {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }
    this.saveTimeout = setTimeout(() => {
      this.persistToDatabase();
    }, 2000);
  }

  async persistToDatabase(): Promise<void> {
    try {
      const state = Y.encodeStateAsUpdate(this);
      const buffer = Buffer.from(state);

      await YjsDocument.findOneAndUpdate(
        { docName: this.name },
        { updates: buffer },
        { upsert: true, new: true }
      );
    } catch (error) {
      console.error(`Failed to persist doc ${this.name}:`, error);
    }
  }

  async loadFromDatabase(): Promise<void> {
    try {
      const doc = await YjsDocument.findOne({ docName: this.name });
      if (doc && doc.updates) {
        const update = new Uint8Array(doc.updates);
        Y.applyUpdate(this, update);
      }
    } catch (error) {
      console.error(`Failed to load doc ${this.name}:`, error);
    }
  }

  destroy(): void {
    if (this.saveTimeout) clearTimeout(this.saveTimeout);
    if (this.autoSaveInterval) clearInterval(this.autoSaveInterval);
    this.persistToDatabase();
    super.destroy();
  }
}

async function getYDoc(docName: string): Promise<WSSharedDoc> {
  let doc = docs.get(docName);
  if (!doc) {
    doc = new WSSharedDoc(docName);
    await doc.loadFromDatabase();
    docs.set(docName, doc);
  }
  return doc;
}

function send(doc: WSSharedDoc, conn: WebSocket, message: Uint8Array) {
  if (conn.readyState === WebSocket.OPEN) {
    try {
      conn.send(message);
    } catch (e) {
      closeConn(doc, conn);
    }
  }
}

function closeConn(doc: WSSharedDoc, conn: WebSocket) {
  const controlledIds = doc.conns.get(conn);
  if (controlledIds) {
    doc.conns.delete(conn);
    awarenessProtocol.removeAwarenessStates(
      doc.awareness,
      Array.from(controlledIds),
      null
    );
  }

  // If no more connections, save and consider cleanup
  if (doc.conns.size === 0) {
    doc.persistToDatabase().then(() => {
      // Keep doc in memory for 60s after last disconnect for quick rejoin
      setTimeout(() => {
        if (doc && doc.conns.size === 0) {
          doc.destroy();
          docs.delete(doc.name);
        }
      }, 60000);
    });
  }
}

function messageListener(conn: WebSocket, doc: WSSharedDoc, message: Uint8Array) {
  try {
    const decoder = decoding.createDecoder(message);
    const messageType = decoding.readVarUint(decoder);

    switch (messageType) {
      case messageSync: {
        const encoder = encoding.createEncoder();
        encoding.writeVarUint(encoder, messageSync);
        syncProtocol.readSyncMessage(decoder, encoder, doc, null);
        const response = encoding.toUint8Array(encoder);
        if (encoding.length(encoder) > 1) {
          send(doc, conn, response);
        }
        break;
      }
      case messageAwareness: {
        const update = decoding.readVarUint8Array(decoder);
        awarenessProtocol.applyAwarenessUpdate(doc.awareness, update, conn);
        break;
      }
    }
  } catch (err) {
    console.error('Y.js message error:', err);
    doc.emit('error', [err]);
  }
}

async function setupWSConnection(conn: WebSocket, docName: string) {
  conn.binaryType = 'arraybuffer';

  const doc = await getYDoc(docName);
  doc.conns.set(conn, new Set());

  conn.on('message', (message: ArrayBuffer) => {
    messageListener(conn, doc, new Uint8Array(message));
  });

  conn.on('close', () => {
    closeConn(doc, conn);
  });

  conn.on('error', () => {
    closeConn(doc, conn);
  });

  // Send initial sync step 1
  {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageSync);
    syncProtocol.writeSyncStep1(encoder, doc);
    send(doc, conn, encoding.toUint8Array(encoder));
  }

  // Send awareness state
  const awarenessStates = doc.awareness.getStates();
  if (awarenessStates.size > 0) {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageAwareness);
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(
        doc.awareness,
        Array.from(awarenessStates.keys())
      )
    );
    send(doc, conn, encoding.toUint8Array(encoder));
  }
}

export function initializeYjsServer(server: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '', `http://${request.headers.host}`);

    // Only handle /yjs/* paths
    if (url.pathname.startsWith('/yjs/')) {
      const docName = url.pathname.slice(5); // Remove '/yjs/' prefix

      if (!docName) {
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
        setupWSConnection(ws, docName);
      });
    }
  });

  console.log('✅ Y.js WebSocket server initialized on /yjs/*');
}

// Autosave snapshot creation service
export async function createAutoSnapshot(workspaceId: string, userId: string): Promise<void> {
  try {
    const docName = `workspace-${workspaceId}`;
    const doc = docs.get(docName);
    if (!doc) return;

    const state = Y.encodeStateAsUpdate(doc);
    const buffer = Buffer.from(state);

    // Upload to storage if large
    let s3Key: string | undefined;
    if (buffer.length > 100000) {
      const storage = getStorage();
      s3Key = `snapshots/${workspaceId}/${Date.now()}.yjs`;
      await storage.upload(s3Key, buffer);
    }

    await new Version({
      workspaceId,
      type: 'full',
      snapshot: buffer,
      s3Key,
      createdBy: userId,
    }).save();
  } catch (error) {
    console.error('Auto-snapshot error:', error);
  }
}
