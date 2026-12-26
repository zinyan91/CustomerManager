import hashlib, re, sys, tempfile
from datetime import UTC, datetime, timedelta
from pathlib import Path
from huggingface_hub import HfApi

conf = Path('/etc/felix-backup')
root = Path('/var/lib/felix-backup')
prefix = 'luna126/stage/'
cutoff = (datetime.now(UTC) - timedelta(days=30)).strftime('%Y%m%dT%H%M%SZ')

def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').digest()

def sync():
    api = HfApi(token=(conf/'token').read_text().strip())
    bucket = (conf/'bucket').read_text().strip()
    if not api.bucket_info(bucket).private:
        raise PermissionError()
    wrapped = conf/'identity.age'
    remote_key = 'luna126/recovery/' + digest(wrapped).hex() + '.age'
    known = {entry.path for entry in api.list_bucket_tree(bucket, recursive=True)}
    if remote_key not in known:
        api.batch_bucket_files(bucket, add=[(str(wrapped), remote_key)])
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        copy = Path(tmp)/'key.age'
        api.download_bucket_files(bucket, files=[(remote_key, str(copy))], raise_on_missing_files=True)
        if digest(copy) != digest(wrapped):
            raise ValueError()
    for project in ('felix', 'crm'):
        pattern = re.compile(project + r'-(\d{8}T\d{6}Z)\.age')
        files = sorted(f for f in root.glob('*.age') if pattern.fullmatch(f.name))
        if not files or pattern.fullmatch(files[-1].name)[1] < cutoff:
            continue
        for f in reversed(files):
            marker = f.with_suffix('.verified')
            if marker.exists():
                continue
            remote = prefix + f.name
            api.batch_bucket_files(bucket, add=[(str(f), remote)])
            with tempfile.TemporaryDirectory(dir=root) as tmp:
                copy = Path(tmp)/'check.age'
                api.download_bucket_files(bucket, files=[(remote, str(copy))], raise_on_missing_files=True)
                if digest(copy) != digest(f):
                    raise ValueError()
            marker.touch()
            print(f.name, 'verified')
        paths = {entry.path for entry in api.list_bucket_tree(bucket, recursive=True) if entry.type == 'file'}
        if prefix + files[-1].name not in paths:
            raise FileNotFoundError()
        expired = [path for path in paths if path.startswith(prefix) and (m := pattern.fullmatch(path[len(prefix):])) and m[1] < cutoff]
        if expired:
            api.batch_bucket_files(bucket, delete=expired)
        for f in files:
            if pattern.fullmatch(f.name)[1] < cutoff:
                f.unlink()
                f.with_suffix('.verified').unlink(missing_ok=True)

try:
    sync()
except Exception as exc:
    sys.exit(type(exc).__name__ + ' upload failed')
