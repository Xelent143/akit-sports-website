// Puts new commits on GitHub main live without anyone opening Railway.
// Railway holds pushes from GitHub users who are not in the Railway workspace,
// so this checks main once a minute and asks Railway to deploy a new commit.
// Needs DEPLOY_TOKEN (a Railway project token for this project only) in the
// service variables. It never prints the token. Without it, it does nothing.

const TOKEN = process.env.DEPLOY_TOKEN || "";
const SERVICE = process.env.RAILWAY_SERVICE_ID || "";
const ENVIRONMENT = process.env.RAILWAY_ENVIRONMENT_ID || "";
const REPO = process.env.DEPLOY_REPO || "https://github.com/Xelent143/akit-sports-website";
const BRANCH = process.env.DEPLOY_BRANCH || "main";
const EVERY_MS = 60_000;
const API = "https://backboard.railway.com/graphql/v2";
const ACTIVE = new Set(["QUEUED", "WAITING", "INITIALIZING", "BUILDING", "DEPLOYING", "SUCCESS", "FAILED", "CRASHED", "SLEEPING"]);

const tried = new Set();

async function railway(query, variables) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "content-type": "application/json", "Project-Access-Token": TOKEN },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(json.errors.map((e) => e.message).join("; "));
  return json.data;
}

// Reads the branch head from GitHub's public git endpoint (no API rate limit).
async function headOfBranch() {
  const res = await fetch(`${REPO}.git/info/refs?service=git-upload-pack`, {
    headers: { "user-agent": "git/2.40 deploy-watch" },
  });
  if (!res.ok) throw new Error(`git refs ${res.status}`);
  const text = await res.text();
  const m = text.match(new RegExp(`([0-9a-f]{40}) refs/heads/${BRANCH}\\b`));
  return m ? m[1] : "";
}

async function alreadyDeployed(sha) {
  const data = await railway(
    `query($s:String!,$e:String!){ deployments(first:20, input:{serviceId:$s, environmentId:$e}){ edges{ node{ status meta } } } }`,
    { s: SERVICE, e: ENVIRONMENT },
  );
  return data.deployments.edges.some(({ node }) => node.meta?.commitHash === sha && ACTIVE.has(node.status));
}

async function tick() {
  const sha = await headOfBranch();
  if (!sha || sha === process.env.RAILWAY_GIT_COMMIT_SHA || tried.has(sha)) return;
  if (await alreadyDeployed(sha)) { tried.add(sha); return; }
  tried.add(sha);
  await railway(
    `mutation($s:String!,$e:String!,$c:String!){ serviceInstanceDeployV2(serviceId:$s, environmentId:$e, commitSha:$c) }`,
    { s: SERVICE, e: ENVIRONMENT, c: sha },
  );
  console.log(`deploy-watch: deploying ${sha.slice(0, 7)} from ${BRANCH}`);
}

export function startDeployWatch() {
  if (!TOKEN || !SERVICE || !ENVIRONMENT) return;
  const run = () => tick().catch((err) => console.log(`deploy-watch: ${String(err.message || err).slice(0, 200)}`));
  setTimeout(run, 20_000);
  setInterval(run, EVERY_MS).unref();
}
