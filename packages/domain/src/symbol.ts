export type SymbolKind = 'function' | 'class' | 'method' | 'constant' | 'global' | 'filter' | 'action';

/** One documented thing: a function, class, method, constant, global or hook. Plain object. */
export interface GuideSymbol {
  id: string;
  kind: SymbolKind;
  name: string;
  file: string;
  line: number;
  signature?: string;
  pluggable?: boolean;
  dynamic?: boolean;
  /** Other declarations of the same id, as `file:line`. */
  alternates?: string[];
  /** Each parameter as source text, in order: `$priority = 10`, `int ...$ids`. Functions and methods. */
  params?: string[];
  /** The declared return type as source text. Functions and methods. */
  returns?: string;
  /** A hook's firing call at its home site: the called function and each argument as source text. Filters and actions. */
  call?: { fn: string; args: string[] };
  /** sha256 of the symbol's syntax tree with comments stripped. */
  hash?: string;
}
