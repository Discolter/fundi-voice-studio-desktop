import {actorWorkloadRows,matchesWorkloadActor} from './actor-workload.js';
import {actorDeliveryRows} from './actor-statistics.js';
import {DEBT_STAGES} from './core.js';

export const ACTOR_DIRECTORY_TABS=[['all','Все'],['main','Основной'],['support','Вспомогательный'],['favorites','Избранные']];
export const ACTOR_PANEL_TABS=[['overview','Обзор'],['projects','Проекты'],['statistics','Статистика'],['notes','Заметки']];
export const ACTOR_LOAD_LABELS={low:'Низкая',medium:'Средняя',high:'Высокая'};
export function actorDirectoryStatus(row,vacations=[]){
  const active=vacations.find(v=>v.actorId===row.actor.id&&v.status==='active');
  const planned=vacations.find(v=>v.actorId===row.actor.id&&v.status==='planned');
  if(active)return {key:'vacation',label:'В отпуске',vacation:active};
  if(planned)return {key:'planned',label:'Отпуск скоро',vacation:planned};
  return row.pending?{key:'busy',label:'На записи'}:{key:'idle',label:'Нет записи'};
}
// Filters never alter the workspace. A project filter scopes BOTH workload and delivery data.
export function actorDirectoryData(state,cloud,ui){
  const projects=(state.projects||[]).filter(p=>!p.hidden&&(ui.workloadIncludeArchive||!p.archived));
  const project=projects.find(p=>p.id===ui.actorProject);
  const scoped={...state,projects:project?[project]:projects};
  const statistics=new Map(actorDeliveryRows(scoped,{vacations:cloud.vacations||[],includeArchived:true}).map(r=>[r.actor.id,r]));
  const favorites=new Set(ui.actorFavorites||[]);
  const all=actorWorkloadRows(scoped,{includeArchived:true}).map(row=>({...row,
    debts:row.assignments.filter(role=>DEBT_STAGES.includes(role.status)).length,
    favorite:favorites.has(row.actor.id),status:actorDirectoryStatus(row,cloud.vacations),statistics:statistics.get(row.actor.id)}));
  const maxLoadScore=all.reduce((max,row)=>Math.max(max,row.score),1);
  const rows=all.filter(row=>{
    const a=row.actor;
    return (!ui.actorCast||ui.actorCast==='all'||(ui.actorCast==='favorites'?row.favorite:a.castGroup===ui.actorCast))&&
      (!ui.actorGender||ui.actorGender==='all'||(a.voiceGroup||'unspecified')===ui.actorGender)&&
      (!ui.actorStatus||ui.actorStatus==='all'||row.status.key===ui.actorStatus)&&
      (!ui.actorLoad||ui.actorLoad==='all'||row.tier===ui.actorLoad)&&
      (!project||row.projects.has(project.id))&&
      matchesWorkloadActor(a,ui.workloadQuery)&&
      (!ui.query||[a.name,a.telegram,a.notes].some(v=>String(v||'').toLocaleLowerCase('ru').includes(ui.query.trim().toLocaleLowerCase('ru'))));
  });
  rows.sort((a,b)=>{
    const load=ui.actorSort==='load-desc'?b.score-a.score:ui.actorSort==='load-asc'?a.score-b.score:0;
    return load||a.actor.name.localeCompare(b.actor.name,'ru',{sensitivity:'base'});
  });
  return {all,rows,projects,project,scoped,maxLoadScore};
}
