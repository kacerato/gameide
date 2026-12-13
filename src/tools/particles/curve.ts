import { h } from '../../ui/dom';
import { textField } from '../asset-kit/ui';

/** Equally spaced size keys, in the same order as the particle file. */
export function sizeCurve(keys: number[], update: (v: number[], rebuild: boolean) => void) {
  const limit = Math.max(2, Math.ceil(Math.max(...keys)));
  const values = [...keys];
  const plot = h('div',{class:'size-curve'});
  plot.style.setProperty('--points', String(values.length));
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  line.setAttribute('viewBox', '0 0 100 100');
  line.setAttribute('preserveAspectRatio','none');
  const path = document.createElementNS(line.namespaceURI, 'polyline');
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  line.append(path);
  plot.append(line);
  const row = textField('Tamanhos ao longo da vida', () => values.join(', '), text => {
    const parsed = text.split(/[,;\s]+/).map(Number).filter(n => Number.isFinite(n) && n >= 0).slice(0,8);
    if (parsed.length) update(parsed,true);
  }, '1, 0.5, 0');
  const x = (i:number) => values.length === 1 ? 50 : 100 * i / (values.length - 1);
  const y = (n:number) => 100 - 100 * n / limit;
  const handles = values.map((_,i) => {
    const handle = h('button', {role:'slider','aria-label':'Tamanho ' + (i+1),'aria-valuemin':0,'aria-valuemax':limit,
      'aria-orientation':'vertical',style:{left:x(i)+'%'}});
    function change(n:number) {
      values[i] = Math.min(limit,Math.max(0,Math.round(n*100)/100));
      draw();
      row.querySelector('input')!.value = values.join(', ');
      update([...values], false);
    }
    handle.onpointerdown = e => handle.setPointerCapture(e.pointerId);
    handle.onpointermove = e => {
      if (!handle.hasPointerCapture(e.pointerId)) return;
      const rect = plot.getBoundingClientRect();
      change((rect.bottom - e.clientY) * limit / rect.height);
    };
    handle.onkeydown = e => {
      if (!['ArrowUp','ArrowRight','ArrowLeft','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      change(values[i] + (e.key === 'ArrowUp' || e.key === 'ArrowRight' ? .05 : -.05));
    };
    return handle;
  });
  function draw() {
    path.setAttribute('points',values.map((n,i) => x(i) + ',' + y(n)).join(' '));
    handles.forEach((handle,i) => {
      handle.style.top = y(values[i]) + '%';
      handle.setAttribute('aria-valuenow', String(values[i]));
      handle.title = String(values[i]);
    });
  }
  plot.append(...handles);
  draw();
  return h('div',null,row,h('div',{class:'curve-wrap'},plot));
}
