# Member profile editing — deployment
Public profiles are built with Hugo. Online editing is disabled until the Worker is configured.
1. Create a Cloudflare Worker; deploy `worker.mjs` as its code. Disable invocation logs if not needed.
2. Create a fine-grained GitHub personal access token limited to this repository, with Contents read/write only. Add it as the encrypted Worker secret `GITHUB_TOKEN`. Never publish it.
3. Run `python generate_links.py all` **outside the repository**. This creates a private links file and a JSON file of SHA-256 hashes. Set the Worker secret `MEMBER_KEY_HASHES` to the JSON contents, not the links. Never commit these files. Send each link privately to its owner.
4. Set `static/profile-edit/config.json` endpoint to the deployed HTTPS Worker URL and commit. Check GitHub Pages deployment.
5. Test with one member: correct link can read/save only that member, changed member ID and revoked key fail, public profile updates after Pages deploys.
6. To rotate one link, rerun `python generate_links.py MEMBER_ID` using the same private state file; update the Worker secret and privately distribute the new link. To revoke use `--revoke`. Keep the state file secure.
7. The public GitHub repository stores profile text and revision history. Do not submit private information. The link itself is a bearer credential; anyone holding it can edit the matching profile. Names, positions, membership and photos remain administrator-managed.
The backend does not need a database. GitHub Pages rebuilds after a profile commit. Free-tier limits and campus network access should be verified before launch.
