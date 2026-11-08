import { describe, expect, it, vi } from 'vitest';
import { SoundBank, animationLoop, type AudioContextLike, type FrameScheduler } from './audio.ts';

function fakeContext(state = 'suspended') {
  const sources: { buffer: unknown; connect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn> }[] = [];
  const context = {
    state,
    destination: 'speakers',
    resume: vi.fn(async () => { context.state = 'running'; }),
    close: vi.fn(async () => { context.state = 'closed'; }),
    decodeAudioData: vi.fn(async (data: ArrayBuffer) => `decoded ${data.byteLength}`),
    createBufferSource: vi.fn(() => {
      const source = { buffer: undefined as unknown, connect: vi.fn(), start: vi.fn() };
      sources.push(source);
      return source;
    }),
  };
  return { context: context as AudioContextLike & typeof context, sources };
}

const files: Record<string, number> = { '/gong.mp3': 3, '/tap.mp3': 5 };
const fakeFetch = vi.fn(async (url: string) => ({ arrayBuffer: async () => new ArrayBuffer(files[url]) }));

async function loadedBank(state = 'suspended') {
  const { context, sources } = fakeContext(state);
  const create = vi.fn(() => context);
  const bank = new SoundBank({ gong: '/gong.mp3', tap: '/tap.mp3' }, create, fakeFetch);
  await bank.load();
  return { bank, context, sources, create };
}

describe('SoundBank', () => {
  it('decodes every sound with a single context', async () => {
    const { context, create } = await loadedBank();
    expect(create).toHaveBeenCalledTimes(1);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(2);
  });

  it('plays a sound on the speakers (TR-3: resuming a suspended context first)', async () => {
    const { bank, context, sources } = await loadedBank();
    expect(bank.play('gong')).toBe(true);
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(sources).toHaveLength(1);
    expect(sources[0].buffer).toBe('decoded 3');
    expect(sources[0].connect).toHaveBeenCalledWith('speakers');
    expect(sources[0].start).toHaveBeenCalledWith(0);
  });

  it('does not resume a running context', async () => {
    const { bank, context } = await loadedBank('running');
    bank.play('tap');
    await bank.unlock();
    expect(context.resume).not.toHaveBeenCalled();
  });

  it('unlocks a suspended context from a user gesture', async () => {
    const { bank, context } = await loadedBank();
    await bank.unlock();
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(context.state).toBe('running');
  });

  it('plays nothing before loading', () => {
    const { context } = fakeContext();
    const bank = new SoundBank({ gong: '/gong.mp3' }, () => context, fakeFetch);
    expect(bank.play('gong')).toBe(false);
    expect(context.createBufferSource).not.toHaveBeenCalled();
  });

  it('is silent for good once closed (TR-4), and closes the context once', async () => {
    const { bank, context, sources } = await loadedBank();
    bank.close();
    expect(context.close).toHaveBeenCalledTimes(1);
    expect(bank.play('gong')).toBe(false);
    await bank.unlock();
    expect(context.resume).not.toHaveBeenCalled();
    expect(sources).toHaveLength(0);
    bank.close();
    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it('closing before any sound creates no context, not even to unlock it', async () => {
    const create = vi.fn(() => fakeContext().context);
    const bank = new SoundBank({ gong: '/gong.mp3' }, create, fakeFetch);
    bank.close();
    await bank.unlock();
    expect(create).not.toHaveBeenCalled();
  });

  it('drops the sounds that finish loading after close()', async () => {
    const { context } = fakeContext();
    const bank = new SoundBank({ gong: '/gong.mp3' }, () => context, fakeFetch);
    const loading = bank.load();
    bank.close();
    await loading;
    expect(context.decodeAudioData).not.toHaveBeenCalled();
    expect(bank.play('gong')).toBe(false);
  });
});

function fakeFrames() {
  let next = 1;
  const pending = new Map<number, () => void>();
  const frames: FrameScheduler = {
    request: (callback) => { pending.set(next, callback); return next++; },
    cancel: vi.fn((handle: number) => { pending.delete(handle); }),
  };
  const flush = () => { const callbacks = [...pending.values()]; pending.clear(); callbacks.forEach((c) => c()); };
  return { frames, flush, pending };
}

describe('animationLoop', () => {
  it('calls step on every frame while it returns true, then done once', () => {
    const { frames, flush, pending } = fakeFrames();
    let left = 3;
    const step = vi.fn(() => --left > 0);
    const done = vi.fn();
    animationLoop(step, done, frames);
    expect(step).toHaveBeenCalledTimes(1);
    flush();
    flush();
    expect(step).toHaveBeenCalledTimes(3);
    expect(done).toHaveBeenCalledTimes(1);
    expect(pending.size).toBe(0);
    flush();
    expect(step).toHaveBeenCalledTimes(3);
  });

  it('stops for good: no more steps, and done is never called (TR-4)', () => {
    const { frames, flush, pending } = fakeFrames();
    const step = vi.fn(() => true);
    const done = vi.fn();
    const stop = animationLoop(step, done, frames);
    flush();
    stop();
    expect(frames.cancel).toHaveBeenCalledWith(2);
    expect(pending.size).toBe(0);
    flush();
    expect(step).toHaveBeenCalledTimes(2);
    expect(done).not.toHaveBeenCalled();
  });

  it('ignores a frame already queued when it is stopped', () => {
    const queued: (() => void)[] = [];
    const frames: FrameScheduler = { request: (callback) => queued.push(callback), cancel: () => {} };
    const step = vi.fn(() => true);
    const stop = animationLoop(step, undefined, frames);
    stop();
    queued.forEach((callback) => callback());
    expect(step).toHaveBeenCalledTimes(1);
  });

  it('has nothing to cancel once finished', () => {
    const { frames } = fakeFrames();
    const stop = animationLoop(() => false, undefined, frames);
    stop();
    expect(frames.cancel).not.toHaveBeenCalled();
  });

  it('uses the browser animation frames by default', () => {
    const request = vi.fn(() => 7);
    const cancel = vi.fn();
    vi.stubGlobal('requestAnimationFrame', request);
    vi.stubGlobal('cancelAnimationFrame', cancel);
    try {
      const stop = animationLoop(() => true);
      expect(request).toHaveBeenCalledTimes(1);
      stop();
      expect(cancel).toHaveBeenCalledWith(7);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('works without done', () => {
    const { frames } = fakeFrames();
    expect(() => animationLoop(() => false, undefined, frames)).not.toThrow();
  });
});
