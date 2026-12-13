import type { Bindings } from './map';

const pad = {
  love: ['a', 'b', 'x', 'y', 'leftshoulder', 'rightshoulder', 'triggerleft', 'triggerright', 'back', 'start', 'leftstick', 'rightstick', 'dpup', 'dpdown', 'dpleft', 'dpright'],
  solar: ['buttonA', 'buttonB', 'buttonX', 'buttonY', 'buttonL1', 'buttonR1', 'buttonL2', 'buttonR2', 'buttonSelect', 'buttonStart', 'buttonThumbL', 'buttonThumbR', 'up', 'down', 'left', 'right'],
  mono: ['A', 'B', 'X', 'Y', 'LeftShoulder', 'RightShoulder', 'LeftTrigger', 'RightTrigger', 'Back', 'Start', 'LeftStick', 'RightStick', 'DPadUp', 'DPadDown', 'DPadLeft', 'DPadRight'],
};

function key(code: string, engine: 'love' | 'solar' | 'mono') {
  const simple = code.replace(/^(Key|Arrow)/, '').replace(/^Digit/, engine === 'mono' ? 'D' : '');
  const mod = /^(Shift|Alt|Control)(Left|Right)$/.exec(code);
  if (engine === 'mono') return mod ? mod[2] + mod[1] : simple === 'Backspace' ? 'Back' : simple;
  if (engine === 'love') {
    if (mod) return (mod[2][0] + mod[1].replace('Control', 'Ctrl')).toLowerCase();
    return simple === 'Enter' ? 'return' : simple.toLowerCase();
  }
  if (mod) return mod[2].toLowerCase() + mod[1].replace('Control', 'Ctrl');
  if (simple === 'Backspace') return 'deleteBack';
  if (simple === 'Delete') return 'deleteForward';
  return simple.startsWith('Page') ? 'page' + simple.slice(4) : simple.toLowerCase();
}

const quote = (s: string) => JSON.stringify(s);

function lua(data: Bindings, love: boolean) {
  const lines = data.actions.map(action => {
    const keys = action.keys.map(k => key(k, love ? 'love' : 'solar'));
    const gamepad = action.buttons.map(i => (love ? pad.love : pad.solar)[i]);
    return '  [' + quote(action.id) + '] = { keys = {' + keys.map(quote).join(', ') + '}, buttons = {' +
      gamepad.map(quote).join(', ') + '}, gestures = {' + action.gestures.map(quote).join(', ') + '} },';
  });
  const start = love ? '' : `
local pressed = {}
local function onKey(event)
  pressed[event.keyName] = event.phase == "down"
end
Runtime:addEventListener("key", onKey)
function M.dispose()
  Runtime:removeEventListener("key", onKey)
  pressed = {}
end
`;
  const poll = love ? `  for _, scan in ipairs(b.keys) do
    if love.keyboard.isScancodeDown(scan) then return true end
  end
  if love.joystick and #b.buttons > 0 then
    for _, joy in ipairs(love.joystick.getJoysticks()) do
      if joy:isGamepad() then
        for _, button in ipairs(b.buttons) do
          if button == "triggerleft" or button == "triggerright" then
            if joy:getGamepadAxis(button) >= 0.5 then return true end
          elseif joy:isGamepadDown(button) then return true end
        end
      end
    end
  end` : `  for _, code in ipairs(b.keys) do if pressed[code] then return true end end
  for _, code in ipairs(b.buttons) do if pressed[code] then return true end end`;
  return `-- GameIDE / input-map.json
local M = {}
local bindings = {
${lines.join('\n')}
}
${start}
function M.down(action, gesture)
  local b = bindings[action]
  if not b then return false end
  if gesture then
    for _, g in ipairs(b.gestures) do if g == gesture then return true end end
  end
${poll}
  return false
end

return M
`;
}

function mono(data: Bindings) {
  const rows = data.actions.map(action => {
    const tests = [
      ...action.keys.map(k => 'keyboard.IsKeyDown(Keys.' + key(k, 'mono') + ')'),
      ...action.buttons.map(i => 'pad.IsButtonDown(Buttons.' + pad.mono[i] + ')'),
      ...action.gestures.map(g => 'gesture == ' + quote(g)),
    ];
    return '        if (action == ' + quote(action.id) + ') return ' + (tests.join(' ||\n            ') || 'false') + ';';
  });
  return `// GameIDE / input-map.json
using Microsoft.Xna.Framework.Input;

public static class InputMap
{
    public static bool Down(string action, KeyboardState keyboard, GamePadState pad, string gesture = "")
    {
${rows.join('\n')}
        return false;
    }
}
`;
}

export function generate(data: Bindings, engine: string) {
  const sample = quote((data.actions.find(a => a.id === 'pular') ?? data.actions[0])?.id ?? 'pular');
  if (engine === 'monogame') return {
    file: 'InputMap.cs', source: mono(data),
    example: 'InputMap.Down(' + sample + ', Keyboard.GetState(), GamePad.GetState(PlayerIndex.One))',
  };
  if (engine === 'love2d' || engine === 'solar2d') return {
    file: 'input_map.lua', source: lua(data, engine === 'love2d'),
    example: 'local controles = require("input_map")\nlocal ativo = controles.down(' + sample + ')',
  };
  return null;
}
