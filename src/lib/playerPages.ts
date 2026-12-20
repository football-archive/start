import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from './csvSimple';
type Row = Record<string,string>;
const read = (name:string) => parseCsv(fs.readFileSync(path.join(process.cwd(),'src/data',name+'.csv'),'utf8'));
const key = (...v:string[]) => JSON.stringify(v);
const norm = (s:string = '') => s.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
export function playerDate(s:string = '') { const m=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/); if(!m)return ''; const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3])); return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?d.toISOString().slice(0,10):''; }
const identity=(n:string,b:string)=>playerDate(b)&&norm(n)?key(norm(n),playerDate(b)):'';
const group=(rows:Row[], fn:(r:Row)=>string)=>{const m=new Map<string,Row[]>();for(const r of rows){const k=fn(r);if(!m.has(k))m.set(k,[]);m.get(k)!.push(r);}return m;};
const windowRank=(r:Row)=>r.window==='winter'?2:r.window==='summer'?1:0;
const recent=(a:Row,b:Row)=>playerDate(b.snapshot_date).localeCompare(playerDate(a.snapshot_date));
const order=(a:Row,b:Row)=>b.season.localeCompare(a.season)||windowRank(b)-windowRank(a)||playerDate(b.join_date).localeCompare(playerDate(a.join_date))||(a.club_key||a.club).localeCompare(b.club_key||b.club);
const clubKey=(r:Row)=>key(r.season,r.league_key||r.league,r.club_key||r.club);
const statFields=['apps','starts','goals','assists'];
const modes=['UCL','UEL','ECL'];

const finalMember=(r:Row, explicit:boolean)=> !/辞退|落選|予備|削減|選外/.test(r.notes||'') && (!/離脱/.test(r.notes||'') || Number(r.apps)>0) && (!explicit || /最終メンバー|追加招集/.test(r.notes||''));
export function buildPlayerPages(preview=false){
 const masters=read('player_master'); const owners=new Map<string,string>(); const slugs=new Set<string>();
 for(const m of masters){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.player_key)||slugs.has(m.player_key))throw Error('Invalid/duplicate player_key: '+m.player_key);slugs.add(m.player_key);for(const n of [m.name_en,...(m.aliases||'').split('|').filter(Boolean)]){const id=identity(n,m.birth_date);if(!id)throw Error('Invalid player identity: '+m.player_key);if(owners.has(id)&&owners.get(id)!==m.player_key)throw Error('Duplicate player identity: '+n);owners.set(id,m.player_key);}}
 const clubs=read('club_squads_site'), nts=read('callups_site').filter(r=>r.country&&r.name_en), names=read('name_map');
 const owner=(r:Row)=>owners.get(identity(r.name_en,r.birth_date))||'';
 const clubBy=group(clubs,owner), ntBy=group(nts,owner), extra=group(read('player_extra'),r=>r.player_key), supplements=group(read('player_career_extra'),r=>r.player_key);
 const nameMap=new Map(names.map(r=>[identity(r.name_en,r.birth_date),r.name_ja]));
 const jaOwners=new Map<string,Set<string>>();for(const r of [...clubs,...nts,...names]){const id=identity(r.name_en,r.birth_date);if(!id||!r.name_ja)continue;const n=norm(r.name_ja);if(!jaOwners.has(n))jaOwners.set(n,new Set());jaOwners.get(n)!.add(owners.get(id)||id);}
 const league=new Map(read('league_master').map(r=>[r.league_key,r]));const standings=read('league_standings');const ranks=new Map(standings.map(r=>[clubKey(r),r.rank]));const leagueRoutes=new Set(standings.filter(r=>/^true$/i.test(league.get(r.league_key)?.is_public||'')).map(r=>key(r.league_key,r.season)));
 const champions=new Map(read('league_season_summary').filter(r=>r.champion_club_key).map(r=>[key(r.league_key,r.season),r.champion_club_key]));
 const meta=new Map(read('ct_season_meta').map(r=>[clubKey(r),r]));const clubRoutes=new Set(clubs.map(clubKey));
 const lp=read('european_league_phase');const participants=new Set(lp.map(r=>key(r.competition,r.season,r.club_key)));const euroSeasons=new Set(lp.map(r=>key(r.competition,r.season)));
 const ntRoutes=new Set(read('country_master').map(r=>r.country_key));const ntMaster=new Map(read('nt_master').map(r=>[r.country_name_ja,r.team_slug]));const ntMeta=new Map(read('nt_tournament_meta').map(r=>[key(r.competition,r.edition,r.team_slug),r.result_ja]));
 const ntGroups=group(nts,r=>key(r.competition,r.edition,r.country));const latestGroups=new Map<string,Row[]>();for(const [k,rows] of ntGroups){const max=rows.map(r=>playerDate(r.snapshot_date)).sort().at(-1)||'';latestGroups.set(k,rows.filter(r=>!max||playerDate(r.snapshot_date)===max));}
 const awards=read('ballon-dor_rankings');const otherAwards=read('competition_awards');
 const tournamentRoutes=new Set([...nts.filter(r=>r.competition==='WC').map(r=>key('WC',r.edition)),...read('tournament_groups_master').filter(r=>r.tournament==='EURO'&&r.stage==='group').map(r=>key('EURO',r.edition)),...['2027','2023','2019','2015','2011','2007','2004','2000'].map(y=>key('AFC',y))]);
 const awardHref=(c:string,y:string)=>euroSeasons.has(key(c,y))||tournamentRoutes.has(key(c,y))?`/${c.toLowerCase()}/${y}/#awards`:'';
 const awardOrder=(y:string)=>Number(y.slice(0,4))+(y.includes('-')?1:0);
 return masters.filter(m=>preview||/^true$/i.test(m.is_public)).map(m=>{
  const cr=clubBy.get(m.player_key)||[], nr=ntBy.get(m.player_key)||[];const supp=supplements.get(m.player_key)||[];
  const merged:Row[]=[];for(const rows of group(cr,clubKey).values()){rows.sort((a,b)=>windowRank(b)-windowRank(a)||recent(a,b));const r={...rows[0]};for(const p of ['',...modes.map(x=>x.toLowerCase()+'_')]){if(statFields.every(f=>!r[p+f])){const prior=rows.find(x=>statFields.some(f=>x[p+f]!==''&&x[p+f]!=null));if(prior)for(const f of statFields)r[p+f]=prior[p+f]||'';}}merged.push(r);}
  const mainKeys=new Set(merged.map(clubKey));for(const rows of group(supp,clubKey).values())if(!mainKeys.has(clubKey(rows[0])))merged.push({...rows.sort((a,b)=>windowRank(b)-windowRank(a)||recent(a,b))[0]});merged.sort(order);
  const career=merged.map(r=>{const cm=meta.get(clubKey(r));const rank=ranks.get(clubKey(r));const result=rank==='1'&&champions.get(key(r.league_key,r.season))===r.club_key?'優勝':rank?`${rank}位`:cm?.rank_ja||'';const competitions=modes.filter(c=>participants.has(key(c,r.season,r.club_key))||cm?.uefa_cup===({UCL:'CL',UEL:'EL',ECL:'ECL'} as Record<string,string>)[c]||statFields.some(f=>!!r[c.toLowerCase()+'_'+f]));return {...r,club:r.club,season:r.season,league_key:r.league_key,club_key:r.club_key,club_shirt_no:r.club_shirt_no,leagueLabel:league.get(r.league_key)?.league_display_ja||r.league,clubHref:clubRoutes.has(clubKey(r))?`/clubs/${encodeURIComponent(r.league_key)}/club/${encodeURIComponent(r.club_key)}/${r.season}/`:'',leagueHref:leagueRoutes.has(key(r.league_key,r.season))?`/clubs/${encodeURIComponent(r.league_key)}/${r.season}/`:'',result,competitions,euroResults:Object.fromEntries(competitions.map(c=>[c,cm?.uefa_cup===({UCL:'CL',UEL:'EL',ECL:'ECL'} as Record<string,string>)[c]?cm.uefa_cup_rank:''])),euroHrefs:Object.fromEntries(competitions.map(c=>[c,euroSeasons.has(key(c,r.season))?`/${c.toLowerCase()}/${r.season}/`:'']))};});
  const national=[];const seen=new Set<string>();for(const r of nr.slice().sort(recent)){if(!['WC','EURO','AFC'].includes(r.competition))continue;const k=key(r.competition,r.edition,r.country);if(seen.has(k))continue;const roster=latestGroups.get(k)||[];if(!roster.includes(r)||!finalMember(r,roster.some(x=>/最終メンバー/.test(x.notes))))continue;seen.add(k);national.push({...r,name_en:r.name_en,birth_date:r.birth_date,country:r.country,edition:r.edition,competition:r.competition,nt_shirt_no:r.nt_shirt_no,apps:r.apps,starts:r.starts,goals:r.goals,assists:r.assists,result:ntMeta.get(key(r.competition,r.edition,ntMaster.get(r.country)||''))||'',href:`/${r.competition.toLowerCase()}/${r.edition}/team/${encodeURIComponent(r.country)}/`});}national.sort((a,b)=>b.edition.localeCompare(a.edition)||a.competition.localeCompare(b.competition));
  const ja=m.name_ja||nameMap.get(identity(m.name_en,m.birth_date))||m.name_en;const safeName=(n:string)=>{const s=jaOwners.get(norm(n));return s?.size===1&&s.has(m.player_key);};
  const honors=[...awards.filter(r=>safeName(r.player_name_ja)).map(r=>({year:r.year,label:'バロンドール',result:r.rank?r.rank+'位':'',href:`/awards/ballon-dor/${r.year}/`})),...otherAwards.filter(r=>safeName(r.player)).map(r=>({year:r.edition,label:r.competition,result:r.award_name,href:awardHref(r.competition,r.edition)}))].sort((a,b)=>awardOrder(b.year)-awardOrder(a.year)||b.year.localeCompare(a.year));
  const profileRows=[...cr,...nr].sort(recent);const latestClub=career[0];const latestNt=nr.filter(r=>r.competition!=='IW'||/^\d{4}\.\d{2}/.test(r.notes||'')).sort((a,b)=>b.edition.slice(0,4).localeCompare(a.edition.slice(0,4))||recent(a,b))[0];
  const pick=(f:string)=>profileRows.find(r=>r[f])?.[f]||'';
  return {master:m,ja,career,national,honors,extras:extra.get(m.player_key)||[],profile:{birth:m.birth_date,nationality:pick('nationality'),height:pick('height_cm'),foot:pick('foot'),positions:[...new Set(profileRows.map(r=>r.position_primary).filter(Boolean))].join(' / '),club:latestClub?.club||'',clubKey:latestClub?.club_key||'',clubHref:latestClub?.clubHref||'',clubSeason:latestClub?.season||'',country:latestNt?.country||'',countryHref:ntRoutes.has(ntMaster.get(latestNt?.country||'')||'')?`/nt/${ntMaster.get(latestNt.country)}/`:'',updated:[...profileRows,...supp].map(r=>playerDate(r.snapshot_date)).sort().at(-1)||''}};
 });
}
