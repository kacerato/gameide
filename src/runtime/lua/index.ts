/**
 * GameIDE shared Lua runtime (LÖVE2D, Solar2D and any Lua framework).
 * ===================================================================
 *
 * Built on wasmoon (Lua 5.4 compiled to WebAssembly). Runs inside the
 * preview iframe. Usage from a framework runtime:
 *
 * ```ts
 * import { LuaVM } from '../../../runtime/lua';
 *
 * const vm = await LuaVM.create({
 *   files,                      // Map<projectPath, bytes> from RuntimeStartOptions
 *   host,                       // RuntimeHost: logs/errors/paused events go here
 *   debug: true,                // line hooks for breakpoints & stepping
 *   breakpoints, stopOnEntry,
 *   bindings: { __mylib_js: { rect: (x, y, w, h) => ... } },   // JS functions visible to Lua
 *   onPause: (p) => p ? stopFrameLoop() : startFrameLoop(),
 * });
 * vm.exec(MY_API_LUA);          // trusted framework API written in Lua (chunk "=gide:...", hidden from stacks)
 * vm.sealGlobals();             // everything defined so far is "built-in" (not listed in Globals scope)
 * const st = vm.runFile('main.lua');      // 'done' | 'paused' | 'error'
 * if (st === 'error') host.emit({ type: 'error', ...vm.lastError(), fatal: true });
 * // each frame:
 * vm.call('love.update', dt);   // or vm.callRef(id, ...) for functions registered with __gide.register(fn)
 * ```
 *
 * Execution model / pause strategy
 * --------------------------------
 * All user code runs as *jobs* inside one long-lived Lua coroutine. A C hook
 * (lua_sethook through wasmoon's addFunction) watches line events; to pause
 * it calls lua_yield(L, 0) from inside the hook, which Lua 5.4 supports for
 * line/count hooks. The coroutine suspends exactly on the breakpoint line, the
 * job returns 'paused' to JS, the runtime stops its frame loop, and the IDE
 * inspects the suspended coroutine with debug.getinfo/getlocal. `continue()`
 * / `step()` resume it in place — a real pause, no source instrumentation and
 * no busy waiting, so the browser stays responsive.
 *
 * Why not Worker + Atomics.wait? It would block a worker thread instead, but
 * the whole game (Canvas/WebGL, WebAudio, input) would have to live in the
 * worker or be proxied per call, which is slow and loses WebAudio. The hook
 * approach works on every browser, with or without cross-origin isolation.
 *
 * Limits: code invoked from a native C function (table.sort comparator,
 * string.gsub callback, __gc) or directly from JS cannot yield — breakpoints
 * there are reported as a warning and skipped. User coroutines are wrapped so
 * a breakpoint inside them pauses the whole chain (shown in the call stack).
 * Framework callbacks that are logically "called by the engine" (physics
 * contacts, events) should be dispatched from Lua code inside a job, not
 * from JS, so they stay debuggable.
 *
 * Debugger features: breakpoints (conditional: `condition` is a Lua
 * expression evaluated in the paused frame; logpoints: `logMessage` with
 * `{expr}` interpolation), pause (next line), step over/into/out, call stack
 * across coroutines, scopes Locais/Upvalues/Globais, variables with refs
 * for tables and closures, evaluate (locals assignable: `x = 10`), REPL.
 * A watchdog pauses (debug) or aborts jobs running longer than 6 s.
 *
 * Profiler: a count hook samples the running function every 1000 VM
 * instructions -> `takeProfile(windowMs)` returns sampled self-time per
 * function; `memoryKB()` = collectgarbage('count').
 *
 * Hot reload: `reloadFile(path, bytes)` re-runs the chunk in a state-
 * preserving environment: existing non-function globals keep their values,
 * new functions are rebound to the upvalue cells of the old ones (locals of
 * the main chunk survive), module tables are patched in place.
 *
 * LuaJIT / Lua 5.1 compatibility shims installed: unpack, loadstring,
 * setfenv/getfenv (via _ENV upvalue), table.getn/maxn, math.pow/mod/atan2/
 * ldexp/frexp/cosh/sinh/tanh/log10, string.gfind, `bit` library (32-bit),
 * tostring/print/string.format print integral floats like LuaJIT ("3" not
 * "3.0") and %d accepts floats. Remaining differences: integer division and
 * `..` concatenation of floats ("x"..3.0 == "x3.0"), goto/integer types exist,
 * no FFI, no `module()`.
 *
 * Lua helpers available to framework code (global `__gide`):
 *   __gide.register(fn) -> id    callable later with vm.callRef(id, ...)
 *   __gide.where(level)          file, line of a caller
 *   __gide.joinargs(...)         print-style formatting
 *   __gide.findModule(name)      project path of a module or nil
 *   __gide.loadfile(path, env)   load a project file
 *   __gide.describe(v)           debugger-style description of a value
 */
export { LuaVM, mapErrorLocation, normalize, LuaMultiReturn } from './vm';
export type { LuaVMOptions, RunStatus, StepKind, LuaError } from './vm';
