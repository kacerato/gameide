import type { FrameworkExtension, Notifier, ProjectTemplate } from '../core/types';
import { registry } from '../core/registry';
import { project } from '../core/project';
import { h, fill, icon } from './dom';
import { frameworkRow, installed, tagged, thumbnail, frameworkMark } from './frameworks';
import { sheet } from './sheets';

export function newProject(notify: Notifier, open: (root:string) => Promise<void>, initial?: FrameworkExtension, template?: ProjectTemplate, all = false) {
  const { box, heading, header, body, close } = sheet('Novo projeto');
  box.classList.add('wizard');
  const back = h('button', {class: 'tb-btn', 'aria-label': 'Voltar'}, icon('back'));
  header.prepend(back);
  const step = (title: string, pos: number, goBack?: () => void, fw?: FrameworkExtension) => {
    heading.textContent = title;
    back.hidden = !goBack;
    back.onclick = goBack ?? null;
    tagged(box, fw);
    fill(body, h('div', {class:'steps', 'aria-label': 'Etapa ' + pos + ' de 3'}, [1,2,3].map(i => h('i',{class:i <= pos ? 'done' : ''}))));
    body.scrollTop = 0;
    box.focus({preventScroll: true});
  };
  function chooseFramework() {
    step('Escolha o framework', 1);
    const fws = installed();
    if (!fws.length) body.append(h('p', null, 'Nenhum framework instalado.'));
    for (const f of fws) body.append(frameworkRow(f, () => chooseTemplate(f), true));
  }
  function chooseTemplate(fw?: FrameworkExtension) {
    step(fw ? 'Templates de ' + fw.name : 'Todos os templates', 2, chooseFramework, fw);
    for (const f of fw ? [fw] : installed()) {
      const templates = registry.templates.filter(x => x.framework === f.id);
      if (!fw) body.append(h('h3', { class: 'row gap' }, frameworkMark(f.id), f.name));
      if (!templates.length) body.append(h('p', null, 'Nenhum template instalado.'));
      for (const { template: t } of templates) {
        body.append(tagged(h('button', { class: 'tpl-row', onclick: () => configure(f,t,() => chooseTemplate(fw)) },
          thumbnail(t), h('span', null, h('b',null,t.name), h('small',null,t.description)),icon('right')), f));
      }
    }
  }
  function configure(f: FrameworkExtension, t: ProjectTemplate, prev = () => chooseTemplate(f)) {
    step('Novo projeto', 3, prev, f);
    const res = t.manifest?.resolution ?? f.defaultResolution;
    const name = h('input', {class:'input', required:true, maxLength:100, value:t.name === 'Vazio' ? 'Meu Jogo' : t.name});
    const dim = (value: number) => h('input',{class:'input',type:'number',min:1,max:16384,required:true,inputmode:'numeric',value});
    const width = dim(res.width), height = dim(res.height);
    const field = (label: string, el: HTMLElement) => h('label', {class:'wizard-field'}, label, el);
    const submit = h('button', { class:'btn big primary pixel',type:'submit' },icon('plus'),'Criar');
    const direction = h('select',{class:'input'}, h('option',{value:'landscape'},'Paisagem'), h('option',{value:'portrait'},'Retrato'));
    direction.value = t.manifest?.orientation ?? (res.width > res.height ? 'landscape' : 'portrait');
    const sync = () => { if (+width.value !== +height.value) direction.value = +width.value > +height.value ? 'landscape' : 'portrait'; };
    width.oninput = height.oninput = sync;
    direction.onchange = () => {
      if ((+width.value > +height.value) !== (direction.value === 'landscape')) [width.value, height.value] = [height.value, width.value];
    };
    const error = h('span', {class:'err', role:'alert'});
    const form = h('form',{class:'wizard-form'},
      h('div',{class:'tpl-row'},thumbnail(t),h('span', null, h('b',null,t.name),h('small',null,f.name))),
      field('Nome do projeto', name),
      h('div',{class:'dimensions'},field('Largura (px)',width),field('Altura (px)',height)),
      field('Orientação', direction), error, submit);
    form.onsubmit = async ev => {
      ev.preventDefault();
      if (!name.value.trim()) { error.textContent = 'Informe o nome do projeto.'; name.focus(); return; }
      if (submit.disabled) return;
      submit.disabled = true;
      submit.textContent = 'Criando…';
      try {
        const root = await project.create(name.value.trim(), f.id, {...t, manifest: { ...t.manifest,
          resolution: {width:+width.value, height:+height.value}, orientation: direction.value as 'portrait'|'landscape' }});
        if (form.isConnected) { close(); await open(root); }
        else notify.info('Projeto criado.');
      } catch (e) {
        error.textContent = String(e);
        submit.disabled = false;
        submit.textContent = 'Criar';
      }
    };
    body.append(form);
  }
  if (initial && template) configure(initial,template);
  else if (initial || all) chooseTemplate(initial);
  else chooseFramework();
}
