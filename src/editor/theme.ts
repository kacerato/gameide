import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { tags as t } from '@lezer/highlight';

export const editorTheme = [
  syntaxHighlighting(HighlightStyle.define([
    {tag:[t.keyword, t.controlKeyword, t.modifier, t.operatorKeyword],color:'var(--keyword)'},
    {tag:[t.string,t.regexp,t.character],color:'var(--string)'},
    {tag:[t.number,t.bool,t.null,t.atom,t.constant(t.name)],color:'var(--literal)'},
    {tag:[t.typeName,t.className,t.namespace,t.propertyName,t.standard(t.name)],color:'var(--symbol)'},
    {tag:[t.function(t.variableName),t.function(t.propertyName)],color:'var(--call)'},
    {tag:[t.operator,t.definitionKeyword,t.tagName],color:'var(--variable)'},
    {tag:[t.punctuation,t.bracket],color:'var(--dim)'},
    {tag:t.comment,color:'var(--faint)'},
    {tag:t.invalid,color:'var(--err)'},
  ])),
  EditorState.phrases.of({
    Find:'Buscar',Replace:'Substituir',next:'Próxima',previous:'Anterior',all:'Todas',
    'match case':'Maiúsculas','regexp':'Regex','by word':'Palavra inteira',
    replace:'Substituir','replace all':'Substituir tudo', close:'Fechar',
    'Go to line':'Ir para a linha',go:'Ir','current match':'Ocorrência atual','on line':'na linha',
    'replaced match on line $':'Substituição na linha $','replaced $ matches':'$ substituições',
    'Fold line':'Recolher linha','Unfold line':'Expandir linha','Completions':'Sugestões',
  }),
];
