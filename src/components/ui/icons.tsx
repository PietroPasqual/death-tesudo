import type { ReactNode } from 'react';

/** Ícones da Kabin, desenhados em grade de 24: contorno reto de 2 px e uma única peça cheia, como a etiqueta na gaveta. */
const icon = (outline: string, solid?: ReactNode) =>
  function Icon({ size = 18 }: { size?: number }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true" className="icon">
        <path d={outline} />
        {solid && <g fill="currentColor" stroke="none">{solid}</g>}
      </svg>
    );
  };

export const SearchIcon = icon('M16.5 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z', <path d="m16.4 14 5.3 5.3-2.4 2.4-5.3-5.3z" />);
export const ToolsIcon = icon('M8 5H5v16h14V5h-3M8.5 12h7M8.5 16.5h4.5', <path d="M8 2h8v6H8z" />);
export const EditIcon = icon('M9 19.5 20.5 8 16 3.5 4.5 15M13 6.5l4.5 4.5', <path d="M4 14.2 9.8 20 2.5 21.5z" />);
export const BrushIcon = icon('M10.5 13.5 19 3.5l2 2L12 15', <path d="M9.8 12.8c2.2.4 3.3 1.9 3.2 3.7-.2 3.4-3.7 5.3-10 4.7 1.7-1 2-2.3 2.2-4 .3-2.7 2-4.8 4.6-4.4z" />);
export const SettingsIcon = icon('M3 7h18M3 17h18', <path d="M13 3h5v8h-5zM6 13h5v8H6z" />);
export const GridIcon = icon('M4 14h6v6H4zM14 4h6v16h-6z', <path d="M3 3h8v8H3z" />);
export const ColumnsIcon = icon('M4 4h6v16H4zM14 4h6v16h-6z', <path d="M4 4h6v5H4zM14 4h6v5h-6z" />);
export const FocusIcon = icon('M5 14h14v6H5z', <path d="M4 3h16v8H4z" />);
export const PlusIcon = icon('M12 4v16M4 12h16');
export const CloseIcon = icon('m5.5 5.5 13 13M18.5 5.5l-13 13');
export const MoreIcon = icon('', <path d="M3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4z" />);
export const TrashIcon = icon('M5.5 9v12h13V9M10 12.5v5M14 12.5v5', <path d="M9 2h6v2h6v3.5H3V4h6z" />);
export const UpIcon = icon('M12 21V9', <path d="m12 2.5 7 8H5z" />);
export const DownIcon = icon('M12 3v12', <path d="m12 21.5-7-8h14z" />);
export const LeftIcon = icon('M21 12H9', <path d="m2.5 12 8-7v14z" />);
export const RightIcon = icon('M3 12h12', <path d="m21.5 12-8 7V5z" />);
export const GuideIcon = icon('M3 9h18v11H3z', <path d="M3 3h9l2 6H3z" />);
export const NoteIcon = icon('M14 3H5v18h14V8M8.5 12h7M8.5 16h7', <path d="m13 2 7 7h-7z" />);
export const LinkIcon = icon('M11 5H4v15h15v-7M10 14l8-8', <path d="M13.5 2.5h8v8z" />);
export const ActionIcon = icon('M3 4h18v16H3z', <path d="m7 7.5 6 4.5-6 4.5z" />);
export const CalcIcon = icon('M5 3h14v18H5zM8.5 13h2M13.5 13h2M8.5 17h2M13.5 17h2', <path d="M8 6h8v3.5H8z" />);
