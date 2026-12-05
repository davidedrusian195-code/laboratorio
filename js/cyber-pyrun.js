// Esecuzione e verifica degli esercizi Python (Pyodide). Senza DOM: usato dall'app e dai test.
const HARNESS = String.raw`
import sys, io, time, json, traceback, builtins

class _LabTimeout(BaseException):
    pass

class _LabFail(Exception):
    pass

_HINTS = {
    'NameError': "Un nome non è definito: controlla di averlo scritto uguale (maiuscole comprese) e di averlo creato prima di usarlo.",
    'SyntaxError': "Errore di sintassi: controlla due punti alla fine di if/for/def, parentesi e virgolette chiuse.",
    'IndentationError': "Rientro sbagliato: dopo i due punti il blocco va spostato di 4 spazi, sempre uguali.",
    'TypeError': "Tipi che non vanno d'accordo: per esempio testo + numero. Usa str() o int() per convertire.",
    'IndexError': "Indice fuori dalla lista: gli indici partono da 0 e arrivano a len(lista) - 1.",
    'KeyError': "Chiave non presente nel dizionario: controlla il nome o usa .get().",
    'ZeroDivisionError': "Divisione per zero.",
    'ValueError': "Valore non valido per quell'operazione, per esempio int('ciao').",
    'AttributeError': "Quel tipo di dato non ha quel metodo: controlla il nome (es. .upper(), .split()).",
    'ModuleNotFoundError': "Modulo non disponibile offline: usa solo la libreria standard.",
}

def _fmt_err(e):
    name = type(e).__name__
    if isinstance(e, _LabTimeout):
        return "Interrotto: il codice gira da troppo tempo. Forse un ciclo while che non finisce mai?"
    line = None
    if isinstance(e, SyntaxError):
        line = e.lineno
        msg = f"Riga {line}: {name}: {e.msg}"
    else:
        tb = traceback.extract_tb(e.__traceback__)
        mine = [f for f in tb if f.filename == 'tuo_codice.py']
        if mine:
            line = mine[-1].lineno
        msg = (f"Riga {line}: " if line else "") + f"{name}: {e}"
    hint = _HINTS.get(name)
    return msg + ("\n→ " + hint if hint else "")

def _exec_user(code, inputs, limit):
    out = io.StringIO()
    feed = list(inputs)
    def fake_input(prompt=''):
        out.write(str(prompt))
        if not feed:
            raise EOFError("input(): non ci sono altri valori simulati per questo esercizio")
        v = feed.pop(0)
        out.write(str(v) + "\n")
        return str(v)
    ns = {'__name__': '__main__', 'input': fake_input}
    start = time.time()
    count = [0]
    def tracer(frame, event, arg):
        count[0] += 1
        if count[0] % 500 == 0 and time.time() - start > limit:
            raise _LabTimeout()
        return tracer
    old = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    err = None
    sys.settrace(tracer)
    try:
        exec(compile(code, 'tuo_codice.py', 'exec'), ns)
    except BaseException as e:
        err = _fmt_err(e)
    finally:
        sys.settrace(None)
        sys.stdout, sys.stderr = old
    return ns, out.getvalue(), err

def _lab_check(code, inputs_json, test, limit):
    ns, printed, err = _exec_user(code, json.loads(inputs_json), limit)
    res = {'out': printed, 'err': err, 'ok': False, 'msg': ''}
    if err is not None and 'Interrotto' in err:
        res['msg'] = err
        return json.dumps(res)
    def fail(m):
        raise _LabFail(m)
    def need(name):
        if name not in ns:
            fail(f"Non trovo «{name}»: l'hai definito con questo nome esatto?")
        return ns[name]
    def call(name, *a):
        f = need(name)
        if not callable(f):
            fail(f"«{name}» dovrebbe essere una funzione (def {name}(...):)")
        buf = io.StringIO(); o2 = sys.stdout; sys.stdout = buf
        t0 = time.time(); c2 = [0]
        def tr(frame, event, arg):
            c2[0] += 1
            if c2[0] % 500 == 0 and time.time() - t0 > limit:
                raise _LabTimeout()
            return tr
        sys.settrace(tr)
        try:
            return f(*a)
        except _LabFail:
            raise
        except BaseException as e:
            fail(f"{name}{a!r} ha dato un errore: " + _fmt_err(e))
        finally:
            sys.settrace(None); sys.stdout = o2
    def lines():
        return [l.rstrip() for l in printed.strip().splitlines()]
    def expect_out(text, what="L'output"):
        got = "\n".join(lines()); want = "\n".join(l.rstrip() for l in text.strip().splitlines())
        if got != want:
            fail(f"{what} non è quello atteso.\nAtteso:\n{want}\nOttenuto:\n{got or '(niente)'}")
    def has(text, m=None):
        if text not in printed:
            fail(m or f"Nell'output manca «{text}».")
    def eq(got, want, m):
        if got != want:
            fail(f"{m}\nAtteso: {want!r}\nOttenuto: {got!r}")
    def rerun(inputs):
        _, o, e = _exec_user(code, inputs, limit)
        if e:
            fail('Con altri valori di input il codice dà errore:\n' + e)
        return o
    env = {'rerun': rerun, 'ns': ns, 'out': printed, 'err': err, 'fail': fail, 'need': need, 'call': call, 'lines': lines, 'expect_out': expect_out, 'has': has, 'eq': eq, 'code': code}
    try:
        if err is not None and 'allow_err' not in test:
            fail("Il codice si ferma con un errore:\n" + err)
        exec(test, env)
        res['ok'] = True
        res['msg'] = 'Tutti i controlli superati.'
    except _LabFail as e:
        res['msg'] = str(e)
    except _LabTimeout:
        res['msg'] = "Interrotto: una tua funzione gira da troppo tempo (ciclo infinito?)."
    except BaseException as e:
        res['msg'] = "Controllo non riuscito: " + _fmt_err(e)
    return json.dumps(res)
`;

let ready = null;
// loader: funzione che ritorna un'istanza Pyodide (diversa tra app e test)
export function initPy(loader) {
  if (!ready) ready = (async () => { const py = await loader(); py.runPython(HARNESS); return py; })();
  return ready;
}
export function resetPy() { ready = null; }
// esegue il codice dell'utente e i test nascosti dell'esercizio
export async function runExercise(py, ex, code, limit = 5) {
  const f = py.globals.get('_lab_check');
  try { return JSON.parse(f(code, JSON.stringify(ex.inputs || []), ex.test, limit)); }
  finally { if (f.destroy) f.destroy(); }
}
