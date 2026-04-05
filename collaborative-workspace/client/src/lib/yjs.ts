import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { IndexeddbPersistence } from 'y-indexeddb';

interface YjsConnection {
  doc: Y.Doc;
  provider: WebsocketProvider;
  indexeddbProvider: IndexeddbPersistence;
  destroy: () => void;
}

export function createYjsConnection(workspaceId: string, userName: string, userColor: string): YjsConnection {
  const doc = new Y.Doc();
  const docName = `workspace-${workspaceId}`;

  // WebSocket provider for server sync
  const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/yjs`;
  const provider = new WebsocketProvider(wsUrl, docName, doc, {
    connect: true,
    maxBackoffTime: 10000,
  });

  // Set awareness (user presence in Y.js layer)
  provider.awareness.setLocalStateField('user', {
    name: userName,
    color: userColor,
  });

  // IndexedDB for offline caching
  const indexeddbProvider = new IndexeddbPersistence(docName, doc);

  indexeddbProvider.on('synced', () => {
    console.log('📦 Content loaded from IndexedDB cache');
  });

  provider.on('status', (event: { status: string }) => {
    console.log(`🔗 Y.js connection: ${event.status}`);
  });

  const destroy = () => {
    provider.destroy();
    indexeddbProvider.destroy();
    doc.destroy();
  };

  return { doc, provider, indexeddbProvider, destroy };
}
