const mockEngineWrite = jest.fn();

// The real engine is a Windows program, so record what would be sent to it.
jest.mock('child_process', () => {
  const { EventEmitter } = require('events');
  return {
    execSync: jest.fn(),
    spawn: () => Object.assign(new EventEmitter(), {
      stdin: { write: mockEngineWrite },
      stdout: new EventEmitter(),
      stderr: new EventEmitter(),
      kill: jest.fn(),
    }),
  };
});

const { once } = require('events');
const WebSocket = require('ws');

process.env.PORT = '0';
const server = require('../server');

const sockets = [];
let port;

async function connect(origin) {
  const ws = new WebSocket(`ws://localhost:${port}`, { origin });
  ws.received = [];
  ws.on('message', (data) => ws.received.push(JSON.parse(data)));
  sockets.push(ws);
  await once(ws, 'open');
  return ws;
}

// The server answers a ping only after it has handled every earlier message.
async function send(ws, data) {
  ws.send(JSON.stringify(data));
  ws.ping();
  await once(ws, 'pong');
}

beforeAll(async () => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  if (!server.listening) await once(server, 'listening');
  port = server.address().port;
});

beforeEach(() => mockEngineWrite.mockClear());
afterEach(() => sockets.splice(0).forEach((ws) => ws.terminate()));
afterAll((done) => { server.close(done); });

test.each(['localhost', '127.0.0.1'])('the dashboard on %s can control the engine', async (host) => {
  const dashboard = await connect(`http://${host}:${port}`);
  await send(dashboard, { cmd: 'start', code: 'x' });
  expect(mockEngineWrite).toHaveBeenCalledWith('{"cmd":"start","code":"x"}\n');
});

test.each(['https://example.com', 'http://localhost:1', 'null', undefined])(
  'a page from %s cannot control the engine or another tab',
  async (origin) => {
    const dashboard = await connect(`http://localhost:${port}`);
    const tab = await connect('https://leetcode.com');
    await send(tab, { cmd: 'agent_registered', title: 'Two Sum', url: 'https://leetcode.com/' });
    await send(dashboard, { type: 'none' });
    const targetTabId = dashboard.received.filter((m) => m.type === 'registered_tabs').pop().tabs.pop().id;

    const page = await connect(origin);
    for (const cmd of ['start', 'list_windows', 'pause', 'resume', 'stop']) {
      await send(page, { cmd });
    }
    await send(page, { cmd: 'start_tab_typing', targetTabId, code: 'x' });
    await send(tab, { type: 'none' });

    expect(mockEngineWrite).not.toHaveBeenCalled();
    expect(tab.received.filter((m) => m.cmd)).toEqual([]);
    expect(page.received.filter((m) => m.type === 'registered_tabs')).toEqual([]);
  }
);

test('a browser tab still gets typing tasks and reports progress', async () => {
  const dashboard = await connect(`http://localhost:${port}`);
  const tab = await connect('https://leetcode.com');
  await send(tab, { cmd: 'agent_registered', title: 'Two Sum', url: 'https://leetcode.com/' });
  await send(dashboard, { type: 'none' });
  const targetTabId = dashboard.received.filter((m) => m.type === 'registered_tabs').pop().tabs.pop().id;

  await send(dashboard, { cmd: 'start', targetTabId, code: 'x' });
  await send(tab, { type: 'progress', percent: 100 });
  await send(dashboard, { type: 'none' });

  expect(tab.received).toContainEqual(expect.objectContaining({ cmd: 'start_tab_typing', code: 'x' }));
  expect(dashboard.received).toContainEqual({ type: 'progress', percent: 100 });
});
