export interface FormField {
  id: string;
  page: number;
  label: string;
  section: number;
  start: number;
  end: number;
  box?: [number,number,number,number];
  prefix?: string;
  suffix?: string;
  check?: boolean;
  legacy?: boolean;
  line?: number;
  x: number;
  y: number;
  width: number;
  erase: number;
  cell?: {height:number; caption?:string; heading?:boolean; center?:boolean; bold?:boolean; italic?:boolean; red?:boolean; leader?:boolean; optionOffset?:number};
}

export interface TemplateMap {
  id: string;
  digest: string;
  fields: FormField[];
}

export type FormValues = Record<string, string>;
