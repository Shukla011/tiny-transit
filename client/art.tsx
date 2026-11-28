import type { TerminalType } from '../shared/types.ts';

export type IconName = 'brand' | 'help' | 'calendar' | 'arrow' | 'undo' | 'reset' | 'test' | 'check' | 'layers' | 'share' | 'close' | 'road' | 'link' | 'trophy' | 'flag' | 'chevron';

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    brand: <><path d="M4 18V9l5-3 5 3v9M14 11l6-3v10M7 13h4m6 0h1m-1 3h1M3 20h18"/><path d="M9 6V3"/></>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 1 1 4.5 2.6c-1 .6-1.6 1.1-1.6 2.4M12 17h.01"/></>,
    calendar: <><rect x="3.5" y="6" width="17" height="15" rx="2"/><path d="M7.5 3v5m9-5v5m-13 3h17M8 15h2m4 0h2"/></>,
    arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
    undo: <path d="M8 7 4 11l4 4m-4-4h10a5 5 0 0 1 0 10"/>,
    reset: <path d="M3.5 12a8.5 8.5 0 1 1 2.5 6m-2.5-1v4h4"/>,
    test: <><circle cx="5" cy="17" r="2"/><circle cx="19" cy="7" r="2"/><path d="M7 17h8a2.5 2.5 0 0 0 0-5h-6a2.5 2.5 0 0 1 0-5h3"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/></>,
    share: <><path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></>,
    close: <path d="m6 6 12 12M6 18 18 6"/>,
    road: <><path d="m7 3-4 18m14-18 4 18M12 3v3m0 4v3m0 4v4"/></>,
    link: <><path d="m10 7 2-2a5 5 0 1 1 7 7l-2 2M7 10l-2 2a5 5 0 1 0 7 7l2-2m-5-2 6-6"/></>,
    trophy: <><path d="M8 3h8v7a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v6m-4 0h8"/></>,
    flag: <path d="M5 21V4m0 1c5-5 9 4 14-1v10c-5 5-9-4-14 1"/>,
    chevron: <path d="m9 5 7 7-7 7"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export function Building({ type }: { type: TerminalType }) {
  return <svg className="building-art" viewBox="0 0 64 64" aria-hidden="true">
    <ellipse cx="32" cy="50" rx="24" ry="6" fill="#26332b" opacity=".12"/>
    {type === 'home' && <>
      <path d="M14 30 32 16l17 14v19H14z" fill="#fff0df"/>
      <path d="M43 27h7v22h-7z" fill="#db9b7c"/>
      <path d="M42 13h6v13h-6z" fill="#ad4935"/>
      <path d="M9 31 31 12l24 19-5 5-19-16-17 16z" fill="#bd593e"/>
      <path d="M9 31 31 12l24 19-5 2-19-16-16 16z" fill="#d6815d"/>
      <path d="M28 49V36h8v13" fill="#a95b40"/>
      <rect x="18" y="35" width="7" height="7" rx="1" fill="#7396a0"/>
      <rect x="39" y="35" width="6" height="7" rx="1" fill="#7396a0"/>
    </>}
    {type === 'school' && <>
      <path d="M10 31h44v20H10z" fill="#f7de9c"/>
      <path d="M8 27h47v6H8z" fill="#bd8537"/>
      <path d="M22 26h20v25H22z" fill="#fff0be"/>
      <path d="m18 26 14-12 14 12v3H18z" fill="#d49b45"/>
      <path d="M32 14V7l11 2-11 5" fill="#a85237"/>
      <circle cx="32" cy="28" r="4" fill="#a97636"/>
      <path d="M28 51V39h8v12" fill="#ad763c"/>
      <path d="M14 37h6v7h-6zm30 0h6v7h-6z" fill="#7d967d"/>
    </>}
    {type === 'hospital' && <>
      <path d="M12 28h12v22H12zm28 0h12v22H40z" fill="#ce7775"/>
      <path d="M20 16h24v34H20z" fill="#fff1e8"/>
      <path d="M18 14h28v5H18z" fill="#b54d56"/>
      <path d="M29 22h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="#ba5360"/>
      <path d="M28 50V41h8v9m-21-17h4v5h-4zm30 0h4v5h-4z" fill="#7e9b9f"/>
    </>}
    {type === 'workplace' && <>
      <path d="M14 25h12v26H14z" fill="#6094a0"/>
      <path d="M25 15h21v36H25z" fill="#b1d6d4"/>
      <path d="M46 15l7 6v30h-7z" fill="#648d99"/>
      <path d="M24 12h22v5H24zM25 7h11v5H25z" fill="#477584"/>
      <path d="M29 22h5v5h-5zm9 0h5v5h-5zm-9 8h5v5h-5zm9 0h5v5h-5zm-9 8h5v5h-5zm9 0h5v5h-5zm-21-7h5v5h-5zm0 9h5v5h-5z" fill="#4b7e91"/>
      <path d="M34 51v-6h6v6" fill="#366274"/>
    </>}
  </svg>;
}

export function Terrain({ type }: { type: 'park' | 'water' }) {
  return <svg className="terrain-art" viewBox="0 0 64 64" aria-hidden="true">
    {type === 'park' ? <>
      <ellipse cx="33" cy="47" rx="24" ry="7" fill="#698f55" opacity=".19"/>
      <path d="M23 47v-9m20 9V34" stroke="#8b7750" strokeWidth="3"/>
      <path d="M11 38c0-9 6-18 12-22 7 4 12 13 12 22-3 5-19 6-24 0Z" fill="#5e965f"/>
      <path d="M11 38c0-9 6-18 12-22-3 10-4 17-1 25-6 0-9-1-11-3Z" fill="#82ad6c"/>
      <path d="M34 35c0-5 4-12 9-16 5 4 9 11 9 16-3 6-15 6-18 0Z" fill="#488056"/>
      <path d="M34 35c0-5 4-12 9-16-2 7-3 12-1 20-4 0-7-2-8-4Z" fill="#659760"/>
      <path d="M8 45h4m38-2h3M27 51h3" stroke="#90a86f" strokeWidth="2" strokeLinecap="round"/>
    </> : <path d="M7 23q5-5 10 0t10 0m6 16q5-5 10 0t10 0M13 47q5-5 10 0t10 0m3-30q5-5 10 0t10 0" fill="none" stroke="#6da9b4" strokeWidth="2.5" strokeLinecap="round"/>}
  </svg>;
}
