"""Roda os testes do site com um comando só.

    python3 testes/rodar.py            # todos (uns 2 minutos)
    python3 testes/rodar.py s20 s4      # só alguns (s4 roda s4a a s4d)
    python3 testes/rodar.py -v s20     # mostra a saída inteira
    python3 testes/rodar.py -j1        # um de cada vez (computador fraco)

Sobe os servidores locais em portas livres (o site, o site dentro de uma subpasta
e uma cópia só para cada teste de atualização, que altera os arquivos), roda os
arquivos s*.py, vários ao mesmo tempo, e diz quais passaram. Sai com código 1 se
algum falhar. Precisa só de Python 3: o Playwright é instalado na primeira vez,
em testes/.venv, se este Python ainda não tiver.
"""
import importlib.util, os, re, shutil, socket, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ORDER = ["s1_", "s3_", "s4a_", "s4b_", "s4c_", "s4d_", "s5_", "s6_", "s7_", "s8_", "s10_", "s11_", "s12_",
         "s13_", "s14_", "s15_", "s17_", "s18_", "s19_", "s20_", "s21_", "s22_"]
# Os testes que mexem no sw.js/index.html usam uma cópia nova do site
NEED_SIM = ("s12_", "s18_")
# Os mais demorados começam primeiro, para nenhum ficar sozinho no fim
LONGEST = ("s20_", "s5_", "s22_", "s17_", "s4b_", "s4d_", "s15_", "s19_", "s11_")
PASS = re.compile(r"FALHAS: nenhuma|PROBLEMAS: nenhum|MIGRAÇÃO OK \[\]|^sem erros$")


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def serve(directory):
    port = free_port()
    proc = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", str(directory)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        try:
            urlopen(f"http://127.0.0.1:{port}/", timeout=1); break
        except OSError:
            time.sleep(0.1)
    return proc, port


def copy_site(dest):
    if dest.exists(): shutil.rmtree(dest)
    shutil.copytree(ROOT, dest, ignore=shutil.ignore_patterns(".git", "testes"))


def prepare():
    """Sem o Playwright neste Python, cria testes/.venv, instala e roda de novo por lá."""
    if importlib.util.find_spec("playwright"): return
    venv = HERE / ".venv"
    python = venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if Path(sys.prefix).resolve() == venv.resolve():
        sys.exit("O Playwright não foi instalado em testes/.venv. Apague essa pasta e tente de novo.")
    if not python.exists() or subprocess.run([str(python), "-c", "import playwright"], capture_output=True).returncode:
        print("Primeira vez: instalando o Playwright em testes/.venv…", flush=True)
        subprocess.run([sys.executable, "-m", "venv", str(venv)], check=True)
        subprocess.run([str(python), "-m", "pip", "install", "-q", "-r", str(HERE / "requirements.txt")], check=True)
        if not Path(os.environ.get("JM_CHROME", "/usr/bin/google-chrome")).exists():
            subprocess.run([str(python), "-m", "playwright", "install", "chromium"], check=True)
    sys.exit(subprocess.run([str(python), *sys.argv]).returncode)


def run_test(f, env, tmp):
    """Roda um arquivo; devolve (passou, segundos, linhas da saída)."""
    server = None
    try:
        if f.name.startswith(NEED_SIM):
            sim = tmp / f"sim-{f.stem}"; copy_site(sim)
            server, port = serve(sim)
            env = dict(env, JM_SIM=str(sim), JM_SIM_BASE=f"http://127.0.0.1:{port}/")
        t = time.time()
        try:
            r = subprocess.run([sys.executable, str(f)], cwd=HERE, env=env, capture_output=True, text=True, timeout=900)
            out, code = r.stdout + r.stderr, r.returncode
        except subprocess.TimeoutExpired as e:
            out, code = (e.stdout or b"").decode(errors="replace") + "\nError: tempo esgotado (15 min)", 1
        lines = [l for l in out.splitlines() if l.strip() and "agent-proxy" not in l]
        return code == 0 and bool(lines and PASS.search(lines[-1].strip())), time.time() - t, lines
    finally:
        if server: server.terminate()


def main(argv):
    verbose = "-v" in argv
    jobs = next((int(a[2:]) for a in argv if re.fullmatch(r"-j\d+", a)), min(4, os.cpu_count() or 1))
    wanted = [a for a in argv if not a.startswith("-")]
    files = []
    for prefix in ORDER:
        f = next(HERE.glob(prefix + "*.py"), None)
        if f and (not wanted or any(f.stem == w or re.match(re.escape(w) + r"[a-z]?_", f.name) for w in wanted)):
            files.append(f)
    if not files:
        print("Nenhum teste com esses nomes."); return 2
    if jobs > 1:
        files.sort(key=lambda f: next((i for i, prefix in enumerate(LONGEST) if f.name.startswith(prefix)), len(LONGEST)))

    tmp = Path(tempfile.mkdtemp(prefix="jm-testes-"))
    sub = tmp / "pages"; sub.mkdir()
    (sub / "jogos-matematicos").symlink_to(ROOT, target_is_directory=True)
    servers = []
    try:
        site, p1 = serve(ROOT); servers.append(site)
        subsrv, p2 = serve(sub); servers.append(subsrv)
        env = dict(os.environ, JM_BASE=f"http://127.0.0.1:{p1}/", JM_SUB_BASE=f"http://127.0.0.1:{p2}/jogos-matematicos/",
                   PYTHONUNBUFFERED="1")
        failed = []
        start = time.time()
        with ThreadPoolExecutor(max(1, jobs)) as pool:
            running = {pool.submit(run_test, f, env, tmp): f for f in files}
            for done in as_completed(running):
                f = running[done]
                ok, seconds, lines = done.result()
                print(f"{'OK   ' if ok else 'FALHA'} {f.stem:24s} {seconds:5.0f}s", flush=True)
                if not ok or verbose:
                    shown = lines if verbose else [l for l in lines if l.startswith("FALHA") or "Error" in l or "Traceback" in l][:12] or lines[-12:]
                    print("      " + "\n      ".join(shown), flush=True)
                if not ok: failed.append(f.stem)
        mins = (time.time() - start) / 60
        print(f"\n{len(files) - len(failed)} de {len(files)} passaram em {mins:.1f} min." + (f" Falharam: {', '.join(failed)}" if failed else ""))
        return 1 if failed else 0
    finally:
        for s in servers: s.terminate()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    prepare()
    sys.exit(main(sys.argv[1:]))
