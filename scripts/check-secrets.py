"""Pattern scan. Never echo candidate values, including in CI."""
import pathlib, re, subprocess, sys
patterns={
 'provider secret':rb'(?:sb_secret_|sk-(?:proj-)?|sk_live_|gh[pousr]_|github_pat_|GOCSPX-|AKIA)[A-Za-z0-9_-]{16,}',
 'private key':rb'-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----',
 'database URL':rb'postgres(?:ql)?://[^\s:/]+:[^\s@]+@',
 'JWT':rb'eyJ[\w-]{8,}\.eyJ[\w-]{16,}\.[\w-]{12,}',
 'assignment':rb'(?i)(?:client_secret|service_role_key|api_secret|access_token|private_key)\s*[:=]\s*["\x27]?[A-Za-z0-9_+/=-]{20,}'
}
def git(*args):
 return subprocess.check_output(['git',*args])
hits=set()
def scan(path,raw):
 if pathlib.PurePosixPath(path).name.startswith('.env') and not path.endswith('.env.example'):
  hits.add(('environment file',path))
 for name,pattern in patterns.items():
  if re.search(pattern,raw):hits.add((name,path))
seen=set()
for rev in git('rev-list','--all').decode().splitlines():
 for line in git('ls-tree','-rz',rev).split(b'\0'):
  if not line:continue
  meta,name=line.split(b'\t',1)
  sha=meta.split()[-1].decode()
  if sha not in seen:
   scan(name.decode(),git('cat-file','blob',sha))
   seen.add(sha)
for path in pathlib.Path('dist').rglob('*'):
 if path.is_file():scan(str(path),path.read_bytes())
for name,path in sorted(hits):print(name,path)
print(len(seen),'unique Git blobs checked;',len(hits),'potential findings')
sys.exit(bool(hits))
