#!/usr/bin/env python3
"""Generate one shared private entry URL and hashed member passwords locally."""
import argparse, getpass, hashlib, hmac, json, os, pathlib, re, secrets
INITIALS = {"chang-meng-yang":"cmy","chang-jing-jie":"cjj","xu-mei-qin":"xmq","zhang-kai-xue":"zkx","zhong-yue":"zy","dai-wang-heng":"dwx","huang-ying":"hy","jiang-qi-xuan":"jqx","li-hong-yuan":"lhy","ma-li-jie":"mlj","ren-jun-xin":"rjx","sun-yao-zong":"syz","wang-ying-ao":"wya","wu-hao-yun":"why","cui-li-wei":"clw","yi-hai-yi":"yhy","jia-shi-qi":"jsq","zhou-wen-jun":"zwj","zhang-jia-hao":"zjh","ding-gu-yu":"dgy"}
p=argparse.ArgumentParser()
p.add_argument("member",nargs="?",default="all",choices=["all"])
p.add_argument("--rotate",action="store_true",help="Replace ALL existing credentials")
a=p.parse_args()
state=pathlib.Path("member-key-hashes.private.json")
link=pathlib.Path("member-links.private.txt")
if (state.exists() or link.exists()) and not a.rotate:
    raise SystemExit("Existing private files found. Do not overwrite. Use --rotate only to replace all credentials.")
suffix=getpass.getpass("Enter the chosen numeric password suffix: ")
if not re.fullmatch(r"[0-9]{6,32}",suffix):
    raise SystemExit("Enter 6–32 digits.")
entry=secrets.token_urlsafe(32)
hashes={member:hmac.new(entry.encode(),(member+"\n"+initials+suffix).encode(),hashlib.sha256).hexdigest() for member,initials in INITIALS.items()}
config={"entry_hash":hashlib.sha256(entry.encode()).hexdigest(),"members":hashes}
def private_write(path,data):
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
    with os.fdopen(fd,"w",encoding="utf-8") as f:f.write(data)
private_write(state,json.dumps(config,separators=(",",":"))+"\n")
private_write(link,"https://wanglab.eitech.edu.cn/profile-edit/#access="+entry+"\n")
print("Created one shared access URL and 20 password verification values.")
print("Copy",state,"into Worker secret MEMBER_KEY_HASHES.")
print("Keep",link,"private and distribute only to lab members.")
