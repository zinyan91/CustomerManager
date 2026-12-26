import hashlib
import time
import os
import re
import sys
import tempfile
from pathlib import Path
from huggingface_hub import HfApi

kind = 'bootstrap' if 'bootstrap' in sys.argv else 'offline'
base = Path('/var/lib/felix-backup')/kind
conf = Path('/etc/felix-backup')

def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()

def publish():
    expected, name = (base/(kind+'.lock')).read_text().split()
    if not re.fullmatch(r'[0-9a-f]{64}\.tar\.age', name):
        raise ValueError()
    local = base/name
    remote = 'luna126/'+kind+'/' + name
    api = HfApi(token=(conf/'token').read_text().strip())
    bucket = (conf/'bucket').read_text().strip()
    if not api.bucket_info(bucket).private:
        raise PermissionError()
    marker = base/(name+'.verified')
    exists = any(f.path == remote and f.size == local.stat().st_size for f in api.list_bucket_tree(bucket, recursive=True) if f.type == 'file')
    if exists and marker.exists() and marker.read_text() == expected and 'drill' not in sys.argv:
        if kind == 'offline':
            for old in base.glob('*.tar.age'):
                if old == local or not re.fullmatch(r'[0-9a-f]{64}\.tar\.age', old.name):
                    continue
                if time.time() - old.stat().st_mtime <= 31*86400:
                    continue
                check = base/(old.name+'.verified')
                if check.is_file() and sha(old) == check.read_text():
                    api.batch_bucket_files(bucket, delete=['luna126/offline/'+old.name])
                    old.unlink()
                    check.unlink()
        return
    if sha(local) != expected:
        raise ValueError()
    if not exists:
        print('uploading', local.stat().st_size, flush=True)
        api.batch_bucket_files(bucket, add=[(str(local), remote)])
    print('downloading', flush=True)
    with tempfile.TemporaryDirectory(dir=base) as tmp:
        copy = Path(tmp)/name
        api.download_bucket_files(bucket, files=[(remote, str(copy))], raise_on_missing_files=True)
        if sha(copy) != expected:
            raise ValueError()
        if 'drill' in sys.argv:
            os.replace(copy, Path('/srv/fcc-dr')/name)
        marker.write_text(expected)
    print('verified', flush=True)

try:
    publish()
except Exception as exc:
    sys.exit(type(exc).__name__ + ' offline sync failed')
