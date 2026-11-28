/**
 * Database palsu untuk integration test.
 *
 * Query Supabase ditulis berantai: supabase.from('x').select('*').eq('a', 1).order(...)
 * `fakeQuery` meniru rantai itu: setiap method mengembalikan dirinya sendiri dan
 * MENCATAT namanya + argumennya di `calls`. Saat rantai di-`await`, hasilnya adalah
 * `result` yang kita tentukan ({ data, error }).
 *
 * Jadi tes bisa memeriksa: "query ini memfilter warung_id?" tanpa database sungguhan.
 */
export type Result = { data: unknown; error: { message: string } | null };
export type Call = [method: string, ...args: unknown[]];

export function fakeQuery(result: Result) {
  const calls: Call[] = [];
  const builder: unknown = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'then') {
          return (resolve: (v: Result) => unknown, reject: (e: unknown) => unknown) =>
            Promise.resolve(result).then(resolve, reject);
        }
        return (...args: unknown[]) => {
          calls.push([String(prop), ...args]);
          return builder;
        };
      },
    }
  );
  return {
    builder,
    calls,
    /** Apakah method ini pernah dipanggil dengan argumen awal tersebut? mis. has('eq', 'warung_id', 'A') */
    has: (method: string, ...args: unknown[]) =>
      calls.some(([m, ...a]) => m === method && args.every((v, i) => JSON.stringify(a[i]) === JSON.stringify(v))),
    /** Argumen dari panggilan pertama method tertentu, mis. argsOf('insert') */
    argsOf: (method: string) => calls.find(([m]) => m === method)?.slice(1),
  };
}

export const ok = (data: unknown): Result => ({ data, error: null });
export const fail = (message: string): Result => ({ data: null, error: { message } });
