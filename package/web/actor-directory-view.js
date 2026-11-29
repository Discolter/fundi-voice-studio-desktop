import {ACTOR_DIRECTORY_TABS,ACTOR_PANEL_TABS,ACTOR_LOAD_LABELS} from './actor-directory.js';
import {ACTOR_GROUPS} from './core.js';

const days=value=>value===null?'—':value<1?(value*24).toLocaleString('ru-RU',{maximumFractionDigits:1})+' ч':value.toLocaleString('ru-RU',{maximumFractionDigits:1})+' дн.';
const lines=row=>row.pendingUnknown?row.pendingLines+' + ?':String(row.pendingLines);
const plural=new Intl.PluralRules('ru');
const roles=count=>count+' '+({one:'роль',few:'роли',many:'ролей',other:'роли'}[plural.select(count)]);
export function renderActorDirectory(data,cloud,ui,{e,icon,options,heading,actorAvatar,episodeLabel,roleStageName}){
  const {all,rows,projects,scoped,maxLoadScore}=data;
  const selected=rows.find(row=>row.actor.id===ui.actorSelected);
  const button=(action,actor,label,ic,extra='')=>`<button type="button" class="icon-btn" data-action="${action}" data-actor="${e(actor.id)}" title="${e(label)}" aria-label="${e(label+' · '+actor.name)}" ${extra}>${icon(ic)}</button>`;
  const favorite=row=>button('actor-favorite',row.actor,row.favorite?'Убрать из избранного':'В избранное','star',`aria-pressed="${row.favorite}"`);
  const status=row=>{const v=row.status.vacation;const hint=v?row.status.label+(v.startDate?' · с '+v.startDate:'')+(v.endDate?' по '+v.endDate:' · Бессрочно'):row.status.label+' · по назначениям в выбранных проектах';return `<span class="ad-status" data-status="${row.status.key}" title="${e(hint)}"><i aria-hidden="true"></i>${row.status.label}</span>`;};
  const load=row=>{
    const percent=Math.round(row.score*100/maxLoadScore);
    const label=`${percent}% от максимальной нагрузки · ${ACTOR_LOAD_LABELS[row.tier]}`;
    return `<span class="ad-load" title="${label}"><meter class="ad-load-bar" min="0" max="${maxLoadScore}" value="${row.score}" aria-label="Нагрузка · ${e(row.actor.name)}" aria-valuetext="${label}"></meter><span class="ad-load-value">${percent}%</span></span>`;
  };
  const projectTag=p=>`<button type="button" class="ad-project-tag" data-action="open-project" data-id="${e(p.id)}" title="${e(p.title)}">${e(p.title)}${p.archived?' · Архив':''}</button>`;
  const quick=row=>button('actor-details',row.actor,'Демо ('+(row.actor.demos||[]).length+')','play')+button('actor-recordings',row.actor,'Записи','mic')+button('edit-actor',row.actor,'Редактировать','edit');
  const metric=(name,value,hint='')=>`<div class="ad-metric"><span>${e(name)}</span><strong>${e(String(value))}</strong>${hint?`<small>${e(hint)}</small>`:''}</div>`;
  const select=(id,label,values,value)=>`<label class="ad-filter"><span>${label}</span><select id="${id}" aria-label="${label}">${options(values,value)}</select></label>`;
  let html=heading('Актёры','Состав, проекты и нагрузка студии',`<button class="btn ghost" data-action="actor-subtab" data-value="stats">${icon('workload')}Общая статистика</button><button class="btn primary" data-action="new-actor">${icon('plus')}Добавить актёра</button>`);
  html+='<div class="ad-summary">'+metric('Актёров в составе',all.length)+metric('Ролей на запись',all.reduce((n,r)=>n+r.pending,0))+metric('На проверке',all.reduce((n,r)=>n+r.inReview,0))+metric('Реплик на запись',all.reduce((n,r)=>n+r.pendingLines,0),all.some(r=>r.pendingUnknown)?'Известное число · есть роли без подсчёта':'По назначениям')+'</div>';
  html+=`<div class="ad-workspace"><section class="ad-directory" aria-label="Список актёров"><div class="ad-tabs" role="tablist" aria-label="Состав">${ACTOR_DIRECTORY_TABS.map(([key,label])=>`<button type="button" role="tab" aria-selected="${ui.actorCast===key}" data-action="actor-cast-tab" data-value="${key}">${label}<span>${all.filter(r=>key==='all'||(key==='favorites'?r.favorite:r.actor.castGroup===key)).length}</span></button>`).join('')}</div>`;
  html+=`<div class="ad-toolbar"><div class="ad-search">${icon('search')}<input type="search" id="workload-search" value="${e(ui.workloadQuery||'')}" autocomplete="off" placeholder="Имя актёра или @Telegram" aria-label="Поиск актёра по имени или Telegram">${ui.workloadQuery?`<button type="button" data-action="workload-search-clear" aria-label="Очистить поиск">${icon('close')}</button>`:''}</div>${select('actor-sort','Порядок',[['name','По имени'],['load-desc','Сначала высокая нагрузка'],['load-asc','Сначала низкая нагрузка']],ui.actorSort)}</div>`;
  html+=`<div class="ad-filters">${select('actor-gender','Пол / голос',[['all','Любой'],['male','Мужской'],['female','Женский'],['unspecified','Не указан']],ui.actorGender)}${select('actor-status','Статус',[['all','Все статусы'],['busy','На записи'],['idle','Нет записи'],['vacation','В отпуске'],['planned','Отпуск скоро']],ui.actorStatus)}${select('actor-load','Нагрузка',[['all','Любая'],['low','Низкая · 0–2'],['medium','Средняя · 3–5'],['high','Высокая · 6+']],ui.actorLoad)}${select('actor-project','Проект',[['all','Все проекты'],...projects.map(p=>[p.id,p.title+(p.archived?' · Архив':'')])],data.project?.id||'all')}</div>`;
  html+=`<div class="ad-scope"><label><input type="checkbox" id="workload-include-archive" ${ui.workloadIncludeArchive?'checked':''}>Учитывать архивные проекты</label><button type="button" class="text-button" data-action="actor-filters-reset">Сбросить фильтры</button></div>`;
  html+=`<div class="ad-table-scroll"><table class="ad-table"><thead><tr><th scope="col"><span class="sr-only">Избранное</span>${icon('star')}</th><th scope="col">Актёр</th><th scope="col">Статус</th><th scope="col">Нагрузка</th><th scope="col">Проекты</th><th scope="col">Действия</th></tr></thead>`;
  for(const [cast,label] of [['main','Основной состав'],['support','Вспомогательный состав'],['','Состав не указан']]){
    const members=rows.filter(r=>(r.actor.castGroup||'')===cast);
    if(!members.length&&(!cast||ui.actorCast!=='all'||ui.workloadQuery||ui.query||ui.actorGender!=='all'||ui.actorStatus!=='all'||ui.actorLoad!=='all'||data.project))continue;
    const dropAttrs=`data-actor-drop="cast" data-drop-cast="${cast}"`;
    html+=`<tbody ${dropAttrs}><tr class="ad-group"><th colspan="6" scope="rowgroup"><div><span>${label}<small>${members.length}</small></span><button type="button" class="text-button" data-action="new-actor" data-cast="${cast}">${icon('plus')}Добавить</button></div></th></tr>`;
    if(!members.length)html+='<tr><td colspan="6" class="ad-empty-group">В этом составе пока никого нет. Можно добавить или перетащить актёра.</td></tr>';
    html+='</tbody>';
    for(const [voice,voiceLabel] of ACTOR_GROUPS){
      const group=members.filter(({actor})=>(actor.voiceGroup||'')===voice);
      if(!group.length)continue;
      const groupName=voice?voiceLabel:'Голос не указан';
      html+=`<tbody class="ad-voice-group" ${dropAttrs} data-voice-group="${voice||'unspecified'}"><tr class="ad-voice-heading"><th colspan="6" scope="rowgroup"><span><i class="ad-voice-marker" aria-hidden="true"></i>${groupName}<small>${group.length}</small></span></th></tr>`;
      for(const row of group){
        const a=row.actor,ps=projects.filter(p=>row.projects.has(p.id)),isSelected=a.id===selected?.actor.id;
        html+=`<tr class="ad-row ${isSelected?'is-selected':''}" data-actor-row="${e(a.id)}" draggable="true" data-drag-actor="${e(a.id)}" data-qv-context="actor" data-qv-actor="${e(a.id)}"><td class="ad-favorite">${favorite(row)}</td><td><div class="ad-person">${actorAvatar(a)}<button type="button" class="ad-person-name" data-action="actor-select" data-actor="${e(a.id)}" aria-pressed="${isSelected}"><strong>${e(a.name)}</strong><small>${a.telegram?'@'+e(a.telegram):'Telegram не указан'}</small></button></div></td><td>${status(row)}</td><td>${load(row)}<small class="ad-work-count">${roles(row.pending)} · ${lines(row)} репл.</small></td><td><div class="ad-project-tags">${ps.slice(0,2).map(projectTag).join('')}${ps.length>2?`<button type="button" class="ad-project-tag" data-action="actor-panel-projects" data-actor="${e(a.id)}" title="Все проекты">+${ps.length-2}</button>`:!ps.length?'<span class="ad-muted">Нет проектов</span>':''}</div></td><td><div class="ad-actions">${quick(row)}</div></td></tr>`;
      }
      html+='</tbody>';
    }
  }
  html+='</table></div>';
  if(!rows.length)html+='<div class="ad-empty">Актёры не найдены.<br><button type="button" class="text-button" data-action="actor-filters-reset">Сбросить фильтры и поиск</button></div>';
  html+=`<footer class="ad-list-footer">Показано ${rows.length} из ${all.length}<span>Выбери актёра для подробностей</span></footer></section>`;
  html+=`<aside class="ad-inspector" aria-label="Подробности актёра" tabindex="-1">`;
  if(!selected)html+='<div class="ad-empty">Выбери актёра из списка</div>';
  else{
    const a=selected.actor,stats=selected.statistics,ps=scoped.projects.filter(p=>selected.projects.has(p.id));
    html+=`<div class="ad-profile"><div class="ad-profile-tools"><span>КАРТОЧКА АКТЁРА</span>${favorite(selected)}</div><div class="ad-profile-person">${actorAvatar(a,true)}<div><h2>${e(a.name)}</h2><p>${a.telegram?'@'+e(a.telegram):'Telegram не указан'}</p></div></div><div class="ad-profile-status">${status(selected)}<span>${a.castGroup==='main'?'Основной состав':a.castGroup==='support'?'Вспомогательный состав':'Состав не указан'} · <span class="ad-profile-voice" data-voice-group="${e(a.voiceGroup||'unspecified')}">${a.voiceGroup==='male'?'Мужской голос':a.voiceGroup==='female'?'Женский голос':'Голос не указан'}</span></span></div><div class="ad-profile-actions"><button type="button" class="btn primary small" data-action="actor-details" data-actor="${e(a.id)}">${icon('play')}Демо</button><button type="button" class="btn ghost small" data-action="actor-recordings" data-actor="${e(a.id)}">${icon('mic')}Записи</button>${button('edit-actor',a,'Редактировать','edit')}</div></div>`;
    html+=`<div class="ad-panel-tabs" role="tablist" aria-label="Карточка актёра">${ACTOR_PANEL_TABS.map(([key,label])=>`<button type="button" role="tab" aria-selected="${ui.actorPanel===key}" data-action="actor-panel-tab" data-value="${key}">${label}</button>`).join('')}</div><div class="ad-panel-body">`;
    const projectList=()=> (ui.actorPanel==='overview'?ps.slice(0,3):ps).map(p=>{
      const assignments=selected.assignments.filter(r=>r.projectId===p.id);
      return `<section class="ad-project-card"><button type="button" class="ad-project-title" data-action="open-project" data-id="${e(p.id)}">${icon('folder')}<strong>${e(p.title)}</strong>${icon('chevron')}</button><small>${roles(assignments.length)}${p.archived?' · Архив':''}</small>${ui.actorPanel==='projects'?assignments.map(r=>{const ep=p.episodes.find(ep=>ep.id===r.episodeId);return `<button type="button" class="ad-assignment" data-qv-open="role" data-qv-project="${e(p.id)}" data-qv-episode="${e(ep.id)}" data-qv-role="${e(r.roleId)}"><span><strong>${e(r.character)}</strong><small>${e(episodeLabel(p,ep))} · ${r.lineCount===null?'Реплики не указаны':r.lineCount+' репл.'}</small></span><small>${e(roleStageName(r.status))}</small></button>`;}).join(''):''}</section>`;
    }).join('')||'<p class="ad-muted">Назначений в выбранных проектах пока нет.</p>';
    if(ui.actorPanel==='overview'){
      html+=`<div class="ad-panel-heading"><h3>Текущая нагрузка</h3></div>${load(selected)}<div class="ad-panel-metrics">${metric('На запись',selected.pending)}${metric('Долги',selected.debts)}${metric('На проверке',selected.inReview)}${metric('Принято',selected.accepted)}</div><div class="ad-line-summary"><span>Всего ролей</span><strong>${selected.total}</strong></div><div class="ad-line-summary"><span>Реплик на запись</span><strong>${lines(selected)}</strong></div>${selected.pendingUnknown?`<p class="ad-muted">Роли без числа реплик: ${selected.pendingUnknown}. Показана известная сумма.</p>`:''}<div class="ad-panel-heading"><h3>Проекты <small>${ps.length}</small></h3><button type="button" class="text-button" data-action="actor-panel-tab" data-value="projects">Все ${icon('arrow')}</button></div>${projectList()}<div class="ad-panel-heading"><h3>Заметки</h3><button type="button" class="text-button" data-action="actor-panel-tab" data-value="notes">Открыть</button></div><p class="ad-note-preview">${e(a.notes||'Заметок пока нет.')}</p>`;
    }else if(ui.actorPanel==='projects')html+=projectList();
    else if(ui.actorPanel==='statistics')html+=`<h3>Статистика сдачи</h3><div class="ad-panel-metrics">${metric('Средняя сдача',days(stats.averageDays),stats.speedCount+' замеров')}${metric('В срок',stats.onTimePercent===null?'—':stats.onTimePercent+'%',stats.withDeadline+' с дедлайном')}${metric('Просрочено',stats.overdue)}${metric('Перезаписи',stats.retakes)}${metric('Средняя перезапись',days(stats.averageRetakeDays),stats.retakeCount+' замеров')}${metric('Принято',stats.accepted)}</div><p class="ad-muted">Только сохранённая история назначений и сдачи. Прочерк означает, что точных дат нет. Периоды известных отпусков исключены из замеров (${stats.excludedVacations}).</p><button type="button" class="btn ghost small" data-action="actor-subtab" data-value="stats">Общая статистика состава</button>`;
    else html+=`<div class="ad-panel-heading"><h3>Заметки студии</h3><button type="button" class="text-button" data-action="actor-notes" data-actor="${e(a.id)}">${icon('edit')}Изменить</button></div><p class="ad-notes">${e(a.notes||'Заметок пока нет.')}</p>`;
    html+=`<p class="ad-panel-scope">${data.project?'Проект: '+e(data.project.title):ui.workloadIncludeArchive?'Активные и архивные проекты':'Активные проекты'} · скрытые проекты не учитываются.</p>`;
    if(!cloud.connected||cloud.error)html+='<p class="ad-muted">Данные об отпусках могут быть неполными: нет подтверждённой связи с Cloud.</p>';
    html+='</div>';
  }
  html+='</aside></div><details class="ad-explainer"><summary>Как считается нагрузка</summary><p>Учитываются роли «Жду запись», «В записи», «На перезапись» и «Дописать». Индекс — большее из количества этих ролей и известных реплик / 50 с округлением вверх. Шкала показывает долю от самого высокого индекса в выбранных проектах. Уровни нагрузки: низкая (0–2), средняя (3–5), высокая (от 6 баллов). «?» означает неизвестное число реплик.</p></details>';
  return '<div class="actor-directory-page">'+html+'</div>';
}
