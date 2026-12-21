import {
  Block,
  COLORS,
  FloorFrame,
  Label,
  Machine,
  MiniLabel,
  Stage,
  Store,
  Wire,
} from '../engine';
import type { VisualProps } from '../registry';

const clamp = (step: number, max: number) => Math.max(0, Math.min(max, step));

export function RequestFlowVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 5);
  const caption = [
    'kubectl sends the manifest to the API server — the only component that talks to etcd directly',
    'API server authenticates, authorizes and runs admission before accepting the object',
    'Admission passes: the object is serialized into etcd, the cluster source of truth',
    'Controllers watch the API server and reconcile — a Deployment creates a ReplicaSet and Pods',
    'The scheduler filters and scores nodes, then binds the pod to a node via the API server',
    'kubelet sees the bound pod, calls the CRI runtime, starts containers and reports status back',
  ][s];

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'control plane', tone: 'accent' },
        { label: 'worker node', tone: 'blue' },
        { label: 'request path', tone: 'ok' },
      ]}
      camera={{ pos: [10.2, 9.2, 10.2], target: [0.15, 0.35, 0.15], zoom: 52 }}
    >
      <FloorFrame center={[-0.15, -1.15]} size={[8.0, 4.6]} active={s <= 4} />
      <FloorFrame center={[2.6, 2.7]} size={[6.4, 2.8]} active={s === 5} />
      <FloorFrame center={[-4.0, 1.9]} size={[2.0, 1.6]} />

      {/* kubectl */}
      <Machine
        pos={[-4.0, 0, 1.9]}
        size={[1.22, 0.72, 0.94]}
        label="kubectl"
        sub="apply -f"
        tone="blue"
        active={s === 0}
        status={s === 0 ? 'active' : 'idle'}
      />

      {/* scheduler */}
      <Machine
        pos={[-2.9, 0, -1.8]}
        size={[1.42, 0.84, 1.05]}
        label="scheduler"
        sub={s === 4 ? 'filter → score → bind' : 'watch · bind'}
        tone={s === 4 ? 'accent' : 'default'}
        active={s === 4}
        status={s === 4 ? 'active' : 'idle'}
      />

      {/* API server */}
      <Machine
        pos={[-0.2, 0, 0]}
        size={[1.72, 1.22, 1.42]}
        label="API server"
        sub=":6443 · stateless"
        tone={s <= 2 ? 'accent' : 'default'}
        active={s === 1 || s === 2}
        status={s === 1 ? 'active' : s === 2 ? 'ok' : 'idle'}
      />

      {/* admission gates */}
      <Block pos={[0.5, 0, 1.05]} size={[0.36, 0.36, 0.36]} visible={s === 1} active={s === 1} radius={0.03}>
        <MiniLabel pos={[0, 0.62, 0]} text="authn" tone="accent" visible={s === 1} />
      </Block>
      <Block pos={[1.0, 0, 1.05]} size={[0.36, 0.36, 0.36]} visible={s === 1} active={s === 1} radius={0.03}>
        <MiniLabel pos={[0, 0.62, 0]} text="authz" tone="accent" visible={s === 1} />
      </Block>
      <Block pos={[1.5, 0, 1.05]} size={[0.36, 0.36, 0.36]} visible={s === 1} active={s === 1} radius={0.03}>
        <MiniLabel pos={[0, 0.62, 0]} text="admit" tone="accent" visible={s === 1} />
      </Block>

      {/* etcd */}
      <Store
        pos={[1.9, 0, -2.6]}
        radius={0.66}
        height={1.22}
        label="etcd"
        sub="raft · MVCC"
        tone={s === 2 ? 'accent' : 'default'}
        active={s === 2}
        status={s === 2 ? 'active' : 'idle'}
      />

      {/* controllers */}
      <Machine
        pos={[3.2, 0, -0.5]}
        size={[1.45, 0.84, 1.1]}
        label="controllers"
        sub={s === 3 ? 'create replicaset' : 'watch · queue'}
        tone={s === 3 ? 'accent' : 'default'}
        active={s === 3}
        status={s === 3 ? 'active' : 'idle'}
      />

      {/* kubelet */}
      <Machine
        pos={[0.2, 0, 2.9]}
        size={[1.4, 0.84, 1.05]}
        label="kubelet"
        sub={s === 5 ? 'start bound pod' : 'sync pod spec'}
        tone={s >= 5 ? 'accent' : 'default'}
        active={s === 5}
        status={s === 5 ? 'active' : 'idle'}
      />

      {/* container runtime */}
      <Machine
        pos={[3.3, 0, 2.0]}
        size={[1.42, 0.86, 1.1]}
        label="runtime"
        sub="CRI · containerd"
        tone={s === 5 ? 'blue' : 'default'}
        active={s === 5}
        status={s === 5 ? 'ok' : 'idle'}
      />

      {/* Running pod appears beside runtime */}
      <Block
        pos={[4.55, 0, 2.95]}
        size={[0.64, 0.64, 0.64]}
        visible={s === 5}
        active={s === 5}
        radius={0.05}
      >
        <mesh position={[0, 0.655, 0]}>
          <boxGeometry args={[0.42, 0.02, 0.08]} />
          <meshBasicMaterial color={COLORS.ok} />
        </mesh>
        <Label pos={[0, 1.02, 0]} text="pod" sub="running" tone="ok" visible={s === 5} />
      </Block>

      {/* Request path wires */}
      <Wire
        from={[-3.32, 0.55, 1.92]}
        to={[-0.95, 0.78, 0.4]}
        active={s === 0 || s === 1}
        color="#555555"
        packets={1}
        speed={0.55}
        label={s <= 1 ? 'apply' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[0.42, 1.02, -0.42]}
        to={[1.62, 0.96, -2.1]}
        active={s === 2}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.5}
        label={s === 2 ? 'persist' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[0.68, 0.78, 0.12]}
        to={[2.55, 0.74, -0.32]}
        active={s === 3}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.32}
        label={s === 3 ? 'watch' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[-0.98, 0.9, -0.48]}
        to={[-2.25, 0.76, -1.45]}
        active={s === 4}
        color="#555555"
        packets={1}
        speed={0.6}
        bend={0.28}
        label={s === 4 ? 'bind' : undefined}
        labelTone="accent"
      />
      <Wire
        from={[0.28, 0.72, 0.86]}
        to={[0.16, 0.74, 2.25]}
        active={s === 5}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.26}
      />
      <Wire
        from={[0.94, 0.68, 2.86]}
        to={[2.55, 0.68, 2.16]}
        active={s === 5}
        color="#555555"
        packets={1}
        speed={0.65}
        bend={0.14}
      />
      <Wire
        from={[3.82, 0.78, 2.36]}
        to={[4.4, 0.34, 2.78]}
        active={s === 5}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.1}
        arrow={false}
      />
      <Wire
        from={[0.05, 0.48, 2.25]}
        to={[-0.18, 0.52, 0.52]}
        active={s === 5}
        reverse
        color={COLORS.ok}
        packets={1}
        speed={0.45}
        bend={-0.12}
      />
    </Stage>
  );
}
