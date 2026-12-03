# Local demonstration operations

The local demonstration uses an isolated X Layer fork. The original local
orchestration and relay directories remain historical evidence and are not
rewritten by the persistent launcher.

## Start or restore

Create a throwaway mnemonic outside the repository and keep it private. The
launcher accepts it through `LOCAL_DEMO_MNEMONIC` or reads the private file
named by `TRANSCRIPTA_LOCAL_MNEMONIC_FILE`.

```sh
LOCAL_DEMO_MNEMONIC="..." \
  TRANSCRIPTA_LOCAL_STATE_DIR=/private/tmp/transcripta-local-demo \
  node experiments/start-local-demo-persistent.mjs
```

The first run forks X Layer, deploys the local contracts once, and writes the
Anvil state plus deployment manifest under the state directory. Later runs
load that state and reuse the same contract addresses and chain history.

The launcher starts Anvil, two encrypted local relay replicas, the local
orchestrator and the frontend as independent detached processes. Stopping the
frontend does not stop the chain, relays or queue worker. Anvil writes a state
snapshot every ten seconds and again on exit through `--state`.

Do not delete the state directory when investigating a failure. To recover the
same demo, restart the individual service against the manifest's RPC and
deployment values. A new isolated state directory is the correct choice for a
new demo; it must not be described as a continuation of the old chain.

## Boundaries

- Chain: `http://127.0.0.1:18546`, chain ID `31337`
- Frontend: `http://127.0.0.1:3100`
- Relay replicas: `http://127.0.0.1:18741` and `http://127.0.0.1:18742`
- No mainnet transaction, public deployment or paid service is used.
- The private presentation photographs remain outside `frontend/public` and
  are not included in production builds.
