"""Roda os testes do site com um comando só.

    python3 testes/rodar.py            # todos (uns 7 minutos)
    python3 testes/rodar.py s20 s4      # só alguns (s4 roda s4a a s4d)
    python3 testes/rodar.py -v s20     # mostra a saída inteira

Sobe três servidores locais em portas livres (o site, uma cópia que os testes
de atualização alteram e o site dentro de uma subpasta), roda cada arquivo s*.py
e diz quais passaram. Sai com código 1 se algum falhar.
Precisa de Python 3 e Playwright (pip install playwright; playwright install chromium).
"""
import os, re, shutil, socket, subprocess, sys, tempfile, time
from pathlib import Path
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ORDER = ["s1_", "s3_", "s4a_", "s4b_", "s4c_", "s4d_", "s5_", "s6_", "s7_", "s8_", "s10_", "s11_", "s12_",
         "s13_", "s14_", "s15_", "s17_", "s18_", "s19_", "s20_", "s21_", "s22_"]
# Os testes que mexem no sw.js/index.html usam uma cópia nova do site
NEED_SIM = ("s12_", "s18_")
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


def main(argv):
    verbose = "-v" in argv
    wanted = [a for a in argv if not a.startswith("-")]
    files = []
    for prefix in ORDER:
        f = next(HERE.glob(prefix + "*.py"), None)
        if f and (not wanted or any(f.stem == w or re.match(re.escape(w) + r"[a-z]?_", f.name) for w in wanted)):
            files.append(f)
    if not files:
        print("Nenhum teste com esses nomes."); return 2

    tmp = Path(tempfile.mkdtemp(prefix="jm-testes-"))
    sim = tmp / "sim"; copy_site(sim)
    sub = tmp / "pages"; sub.mkdir()
    (sub / "jogos-matematicos").symlink_to(ROOT, target_is_directory=True)
    servers = []
    try:
        site, p1 = serve(ROOT); servers.append(site)
        simsrv, p2 = serve(sim); servers.append(simsrv)
        subsrv, p3 = serve(sub); servers.append(subsrv)
        env = dict(os.environ, JM_BASE=f"http://127.0.0.1:{p1}/", JM_SIM_BASE=f"http://127.0.0.1:{p2}/",
                   JM_SIM=str(sim), JM_SUB_BASE=f"http://127.0.0.1:{p3}/jogos-matematicos/", PYTHONUNBUFFERED="1")
        failed = []
        start = time.time()
        for f in files:
            if f.name.startswith(NEED_SIM): copy_site(sim)
            t = time.time()
            try:
                r = subprocess.run([sys.executable, str(f)], cwd=HERE, env=env, capture_output=True, text=True, timeout=900)
                out, code = r.stdout + r.stderr, r.returncode
            except subprocess.TimeoutExpired as e:
                out, code = (e.stdout or "") if isinstance(e.stdout, str) else "", "tempo esgotado"
            lines = [l for l in out.splitlines() if l.strip() and "agent-proxy" not in l]
            last = lines[-1].strip() if lines else ""
            ok = code == 0 and bool(PASS.search(last))
            print(f"{'OK   ' if ok else 'FALHA'} {f.stem:24s} {time.time() - t:5.0f}s", flush=True)
            if not ok or verbose:
                shown = lines if verbose else [l for l in lines if l.startswith("FALHA") or "Error" in l or "Traceback" in l][:12] or lines[-12:]
                print("      " + "\n      ".join(shown))
            if not ok: failed.append(f.stem)
        mins = (time.time() - start) / 60
        print(f"\n{len(files) - len(failed)} de {len(files)} passaram em {mins:.1f} min." + (f" Falharam: {', '.join(failed)}" if failed else ""))
        return 1 if failed else 0
    finally:
        for s in servers: s.terminate()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
