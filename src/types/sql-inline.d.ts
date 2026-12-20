declare module 'sql.js/dist/sql-wasm-inline.js' {
  import type initSqlJs from 'sql.js';
  const initSqlJsInline: typeof initSqlJs;
  export default initSqlJsInline;
}
