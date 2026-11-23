import os, sys, subprocess, pathlib, warnings
warnings.filterwarnings('ignore')
import pgserver

srv = pgserver.get_server('/tmp/pgdata')
URI = srv.get_uri()
PSQL = str(next(pathlib.Path(os.path.expanduser('~/.local/lib/python3.10/site-packages/pgserver')).rglob('bin/psql')))

def raw(sql, quiet=True):
    """Ejecuta SQL y devuelve (exito, salida). ON_ERROR_STOP para detectar fallos de verdad."""
    r = subprocess.run([PSQL, URI, '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-c', sql],
                       capture_output=True, text=True)
    return r.returncode == 0, (r.stdout + r.stderr).strip()

def as_user(uid, sql):
    prefix = "set role authenticated; " + (f"set test.uid='{uid}'; " if uid else "")
    return raw(prefix + sql)
