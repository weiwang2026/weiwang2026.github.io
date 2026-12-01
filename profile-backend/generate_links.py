#!/usr/bin/env python3
"""Generate or rotate a member's private link. Keep output files OFF GitHub."""
import argparse, hashlib, json, os, pathlib, secrets
IDS = ["chang-meng-yang","chang-jing-jie","xu-mei-qin","zhang-kai-xue","zhong-yue","dai-wang-heng","huang-ying","jiang-qi-xuan","li-hong-yuan","ma-li-jie","ren-jun-xin","sun-yao-zong","wang-ying-ao","wu-hao-yun","cui-li-wei","yi-hai-yi","jia-shi-qi","zhou-wen-jun","zhang-jia-hao","ding-gu-yu"]
p=argparse.ArgumentParser()
p.add_argument("member",choices=IDS+["all"])
p.add_argument("--revoke",action="store_true")
p.add_argument("--state",default="member-key-hashes.private.json")
p.add_argument("--links",default="member-links.private.txt")
a=p.parse_args()
state=pathlib.Path(a.state); links=pathlib.Path(a.links)
hashes=json.loads(state.read_text()) if state.exists() else {}
members=IDS if a.member=="all" else [a.member]
out=[]
for member in members:
    if a.revoke:
        hashes.pop(member,None)
    else:
        key=secrets.token_urlsafe(32)
        hashes[member]=hashlib.sha256(key.encode()).hexdigest()
        out.append(member+" https://wanglab.eitech.edu.cn/profile-edit/#id="+member+"&key="+key)
def private_write(path,data):
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
    with os.fdopen(fd,"w",encoding="utf-8") as f:f.write(data)
private_write(state,json.dumps(hashes,separators=(",",":"))+"\n")
if out:private_write(links,"\n".join(out)+"\n")
print("Update the Worker secret MEMBER_KEY_HASHES from",state)
if out:print("Private links saved to",links,"; distribute individually and do not commit.")
