import {
  Block,
  COLORS,
  CellRow,
  FloorFrame,
  HexNode,
  Label,
  Machine,
  MiniLabel,
  PodNode,
  SlabStack,
  Stage,
  Store,
  Wire,
  Zone,
} from '../engine';
import type { StageLegendItem, Tone } from '../engine';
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

/* ───────────────────────── Reconcile: k8s-02-objects ───────────────────────── */

export function ReconcileVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const captions = [
    'Every API object carries desired spec and observed status — you write spec, controllers own status',
    'The API server validates inputs against the typed schema, applies defaults, and lets CRDs add new kinds',
    'An informer watch fills a deduplicated work queue; the controller reads current state and reconciles to spec',
    'A spec change bumps generation; observedGeneration lags until the controller catches up and conditions report progress',
    'Server-side apply tracks field managers; ownerReferences cascade deletes and finalizers hold cleanup before removal',
  ];
  const legends: StageLegendItem[][] = [
    [
      { label: 'desired spec', tone: 'accent' },
      { label: 'observed status', tone: 'ok' },
      { label: 'object envelope', tone: 'violet' },
    ],
    [
      { label: 'typed schema', tone: 'accent' },
      { label: 'custom resource', tone: 'violet' },
      { label: 'defaulting', tone: 'ok' },
    ],
    [
      { label: 'controller loop', tone: 'accent' },
      { label: 'watch feed', tone: 'ok' },
      { label: 'work queue', tone: 'warn' },
    ],
    [
      { label: 'generation', tone: 'accent' },
      { label: 'observedGeneration', tone: 'warn' },
      { label: 'conditions', tone: 'ok' },
    ],
    [
      { label: 'ownership', tone: 'accent' },
      { label: 'field conflict', tone: 'warn' },
      { label: 'finalizer', tone: 'bad' },
    ],
  ];

  const centerItems = [0, 1, 2].map((i) => ({
    tone: (i === 0 ? 'accent' : i === 2 ? 'ok' : 'default') as Tone,
    active: s === 0 ? i === 0 : s === 4 ? i === 2 : false,
  }));
  const specItems = [0, 1, 2, 3].map((i) => ({
    tone: (i === 0 ? 'accent' : i === 1 ? 'ok' : 'default') as Tone,
    active: s === 3 ? true : s === 0 ? i === 0 : false,
  }));
  const statusItems = [0, 1, 2, 3].map((i) => ({
    tone: (s === 3 && i === 3 ? 'warn' : i === 0 ? 'ok' : 'default') as Tone,
    active: s === 3 ? i === 3 : s === 0 ? i === 0 : false,
  }));
  const controllerSub = ['owns status', 'typed client', 'informer loop', 'sets observed', 'server-side'][s];
  const controllerStatus = s === 2 ? 'active' : s === 3 ? 'warn' : s === 4 ? 'ok' : 'idle';

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={legends[s]}
      camera={{ pos: [10.4, 9.6, 10.4], target: [0, 0.45, 0], zoom: 47 }}
    >
      <FloorFrame center={[0, 0]} size={[9.4, 8.4]} active={s === 2} />

      {/* API server / etcd source of truth */}
      <FloorFrame center={[-2.0, -2.0]} size={[2.2, 2.2]} active={s === 1 || s === 2} />
      <Store
        pos={[-2.0, 0, -2.0]}
        radius={0.72}
        height={1.32}
        label="API · etcd"
        sub="source of truth"
        tone={s === 1 || s === 2 ? 'accent' : 'default'}
        active={s === 1 || s === 2}
        status={s === 1 || s === 2 ? 'active' : 'ok'}
        labelVisible={s !== 4}
      />

      {/* Desired spec tower */}
      <FloorFrame center={[-2.6, 2.6]} size={[2.4, 2.0]} active={s === 0 || s === 3} />
      <Block
        pos={[-2.6, 0, 2.6]}
        size={[1.92, 0.16, 1.2]}
        color="#181818"
        radius={0.05}
        lift={0}
        edgeColor={s === 0 || s === 3 ? accent : COLORS.edgeDim}
      />
      <SlabStack pos={[-2.6, 0.18, 2.6]} items={specItems} slabSize={[1.62, 0.2, 0.98]} gap={0.07} />
      <Label
        pos={[-2.6, 1.62, 2.6]}
        text="Desired spec"
        sub={s === 3 ? 'generation 4' : 'you write'}
        tone={s === 0 || s === 3 ? 'accent' : 'default'}
        visible={s !== 4}
      />

      {/* Observed status tower */}
      <FloorFrame center={[2.6, -2.6]} size={[2.4, 2.0]} active={s === 0 || s === 3} />
      <Block
        pos={[2.6, 0, -2.6]}
        size={[1.92, 0.16, 1.2]}
        color="#181818"
        radius={0.05}
        lift={0}
        edgeColor={s === 0 || s === 3 ? accent : COLORS.edgeDim}
      />
      <SlabStack pos={[2.6, 0.18, -2.6]} items={statusItems} slabSize={[1.62, 0.2, 0.98]} gap={0.07} />
      <Label
        pos={[2.6, 1.62, -2.6]}
        text="Observed status"
        sub={s === 3 ? 'observed 3' : 'controller owns'}
        tone={s === 3 ? 'warn' : s === 0 ? 'ok' : 'default'}
        visible={s !== 4}
      />

      {/* API object envelope at center */}
      <Block
        pos={[0.2, 0, 0.2]}
        size={[1.82, 0.14, 1.08]}
        color="#181818"
        radius={0.05}
        lift={0}
        edgeColor={s === 0 || s === 4 ? accent : COLORS.edgeDim}
      />
      <SlabStack pos={[0.2, 0.16, 0.2]} items={centerItems} slabSize={[1.58, 0.16, 0.9]} gap={0.06} />
      <Label
        pos={[0.2, 1.08, 0.2]}
        text="API object"
        sub={s === 0 ? 'spec + status' : s === 4 ? 'ownership' : undefined}
        tone={s === 0 || s === 4 ? 'accent' : 'default'}
        visible={s === 0 || s === 4}
      />

      {/* Controller */}
      <Machine
        pos={[3.0, 0, 0.1]}
        size={[1.5, 0.95, 1.15]}
        label="controller"
        sub={controllerSub}
        labelPos={[3.0, 1.45, 0.1]}
        labelVisible={s === 2 || s === 4}
        tone={s === 2 || s === 3 ? 'accent' : 'default'}
        active={s === 2 || s === 3}
        status={controllerStatus}
      />

      {/* Schema validation gate (step 1) and informer (step 2) share a pad */}
      <HexNode
        pos={[-2.8, 0, -0.2]}
        radius={0.62}
        height={0.5}
        label="schema"
        sub="typed"
        tone={s === 1 ? 'accent' : 'default'}
        active={s === 1}
        visible={s === 1}
      />
      <Machine
        pos={[0.6, 0, -2.9]}
        size={[1.15, 0.7, 0.92]}
        label="CRD"
        sub="custom kind"
        tone="violet"
        active={s === 1}
        status={s === 1 ? 'active' : 'idle'}
        visible={s === 1}
      />
      <HexNode
        pos={[-2.8, 0, -0.2]}
        radius={0.62}
        height={0.5}
        label="informer"
        sub="watch"
        tone="accent"
        active={s === 2}
        visible={s === 2}
      />

      {/* Work queue lane (step 2) */}
      {s === 2 && (
        <CellRow
          start={[0.1, 0, 2.4]}
          count={3}
          axis="x"
          size={[0.56, 0.56, 0.56]}
          gap={0.14}
          active={[1]}
          label="work queue"
          showValues={false}
        />
      )}

      {/* Generation vs observedGeneration (step 3) */}
      {s === 3 && (
        <>
          <CellRow
            start={[0.1, 0, 2.4]}
            count={4}
            axis="x"
            size={[0.42, 0.42, 0.42]}
            gap={0.1}
            active={[3]}
            showValues={false}
          />
          <Label pos={[0.62, 1.0, 2.4]} text="generation" sub="4 · latest" tone="accent" />
          <CellRow
            start={[3.9, 0, -2.2]}
            count={4}
            axis="z"
            size={[0.36, 0.36, 0.36]}
            gap={0.07}
            active={[2]}
            ghost={[3]}
            showValues={false}
          />
          <Label pos={[3.62, 1.05, -1.5]} text="observed" sub="3 · catching up" tone="warn" />

          <Block pos={[1.55, 0, 0.45]} size={[0.5, 0.44, 0.5]} active radius={0.05}>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[0.3, 0.02, 0.5]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
          </Block>
          <MiniLabel pos={[1.55, 0.72, 0.45]} text="Available" tone="ok" />

          <Block pos={[2.05, 0, 1.05]} size={[0.5, 0.44, 0.5]} active radius={0.05}>
            <mesh position={[0, 0.45, 0]}>
              <boxGeometry args={[0.3, 0.02, 0.5]} />
              <meshBasicMaterial color={COLORS.warn} />
            </mesh>
          </Block>
          <MiniLabel pos={[2.05, 0.72, 1.05]} text="Progressing" tone="warn" />
        </>
      )}

      {/* Field managers (step 4) */}
      {s === 4 && (
        <>
          <HexNode
            pos={[-2.8, 0, -0.2]}
            radius={0.62}
            height={0.5}
            label="field mgr"
            sub="platform-ci"
            tone="accent"
            active
          />
          <HexNode
            pos={[0.6, 0, -2.9]}
            radius={0.58}
            height={0.5}
            label="field mgr"
            sub="kubectl"
            tone="warn"
            active
          />
        </>
      )}

      {/* Ownership chain + finalizer (step 4) */}
      {s === 4 && (
        <>
          <Block pos={[0.15, 0, 2.35]} size={[0.75, 0.5, 0.7]} active radius={0.05}>
            <mesh position={[0, 0.508, 0]}>
              <boxGeometry args={[0.5, 0.02, 0.06]} />
              <meshBasicMaterial color={accent} />
            </mesh>
          </Block>
          <MiniLabel pos={[0.15, 0.78, 2.35]} text="Deployment" tone="accent" />
          <Block pos={[1.25, 0, 2.35]} size={[0.7, 0.6, 0.65]} active radius={0.05}>
            <mesh position={[0, 0.608, 0]}>
              <boxGeometry args={[0.46, 0.02, 0.06]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
          </Block>
          <MiniLabel pos={[1.25, 0.88, 2.35]} text="ReplicaSet" tone="accent" />
          <Block pos={[2.35, 0, 2.35]} size={[0.62, 0.5, 0.62]} active radius={0.05}>
            <mesh position={[0, 0.508, 0]}>
              <boxGeometry args={[0.4, 0.02, 0.06]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
          </Block>
          <MiniLabel pos={[2.35, 0.78, 2.35]} text="Pod" tone="accent" />

          <Wire
            from={[0.15, 0.55, 2.35]}
            to={[1.25, 0.62, 2.35]}
            active
            color="#555555"
            packets={1}
            speed={0.5}
            bend={0.15}
          />
          <Wire
            from={[1.25, 0.62, 2.35]}
            to={[2.35, 0.55, 2.35]}
            active
            color="#555555"
            packets={1}
            speed={0.5}
            bend={0.15}
          />

          <Block pos={[1.4, 0, 1.35]} size={[0.6, 0.45, 0.6]} active radius={0.05}>
            <mesh position={[0, 0.458, 0]}>
              <boxGeometry args={[0.42, 0.02, 0.06]} />
              <meshBasicMaterial color={COLORS.warn} />
            </mesh>
          </Block>
          <MiniLabel pos={[1.4, 0.72, 1.35]} text="finalizer" tone="warn" />
          <Wire
            from={[0.45, 0.5, 0.35]}
            to={[1.13, 0.45, 1.2]}
            active
            color="#555555"
            packets={0}
            arrow={false}
            bend={0.2}
          />
        </>
      )}

      {/* Field linkage in the anatomy view */}
      {s === 0 && (
        <>
          <Wire
            from={[0.2, 0.65, 0.2]}
            to={[-2.6, 1.0, 2.6]}
            active
            color="#555555"
            packets={0}
            arrow={false}
            bend={0.32}
          />
          <Wire
            from={[0.2, 0.65, 0.2]}
            to={[2.6, 1.0, -2.6]}
            active
            color="#555555"
            packets={0}
            arrow={false}
            bend={0.32}
          />
        </>
      )}

      {/* Schema validation paths (step 1) */}
      {s === 1 && (
        <>
          <Wire
            from={[-2.6, 1.0, 2.6]}
            to={[-2.0, 1.2, -2.0]}
            active
            color="#555555"
            packets={1}
            speed={0.5}
            bend={0.45}
          />
          <Wire
            from={[0.6, 0.78, -2.9]}
            to={[-1.4, 1.05, -1.95]}
            active
            color="#555555"
            packets={1}
            speed={0.55}
            bend={0.25}
          />
          <Wire
            from={[-2.8, 0.55, -0.2]}
            to={[-1.45, 1.1, -1.7]}
            active
            color="#555555"
            packets={2}
            speed={0.55}
            bend={0.25}
            label="validate"
            labelAt={0.85}
          />
        </>
      )}

      {/* Reconciliation loop wires (steps 2 and 3) */}
      {s === 2 && (
        <>
          <Wire
            from={[-1.55, 1.05, -1.55]}
            to={[-2.45, 0.55, -0.15]}
            active
            color="#555555"
            packets={2}
            speed={0.55}
            bend={0.25}
            label="watch"
            labelAt={0.2}
          />
          <Wire
            from={[-2.6, 0.5, -0.25]}
            to={[0.35, 0.6, 2.35]}
            active
            color="#555555"
            packets={2}
            speed={0.5}
            bend={0.3}
          />
          <Wire
            from={[1.55, 0.58, 2.4]}
            to={[2.55, 0.95, 0.55]}
            active
            color="#555555"
            packets={2}
            speed={0.55}
            bend={0.25}
          />
          <Wire
            from={[3.0, 0.9, 0.0]}
            to={[-1.55, 1.15, -1.55]}
            active
            color="#555555"
            packets={2}
            speed={0.45}
            bend={0.55}
          />
        </>
      )}
      <Wire
        from={[-2.6, 1.0, 2.6]}
        to={[2.55, 0.95, 0.35]}
        active={s === 2 || s === 3}
        visible={s === 2 || s === 3}
        color="#555555"
        packets={s === 3 ? 2 : 1}
        speed={0.5}
        bend={0.35}
      />
      <Wire
        from={[3.0, 1.0, 0.0]}
        to={[2.6, 1.05, -2.55]}
        active={s === 2 || s === 3}
        visible={s === 2 || s === 3}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.5}
        label={s === 3 ? 'lag' : undefined}
        labelTone={s === 3 ? 'warn' : undefined}
      />

      {/* Ownership / field manager wires (step 4) */}
      {s === 4 && (
        <>
          <Wire
            from={[-2.35, 0.55, -0.1]}
            to={[0.05, 0.62, 0.2]}
            active
            color="#555555"
            packets={2}
            speed={0.55}
            bend={0.35}
          />
          <Wire
            from={[0.35, 0.7, -2.5]}
            to={[0.15, 0.62, 0.1]}
            active
            color="#555555"
            packets={2}
            speed={0.55}
            bend={0.35}
            label="conflict"
            labelTone="warn"
          />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── Workflow: k8s-05-workflow ───────────────────────── */

export function WorkflowVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const captions = [
    'Imperative commands mutate live objects and drift; a declarative manifest keeps intent in a reviewable file that apply converges',
    'Validate before sending: client dry-run checks syntax, server dry-run runs admission, kubectl diff previews the change',
    'kubectl apply patches the live object; server-side apply tracks field ownership per manager and surfaces conflicts',
    'A successful apply only means the API server stored the object — watch rollout status, wait and read events until pods are healthy',
    'Keep manifests in Git; revert the commit or rollout undo to restore the previous ReplicaSet, then let the declarative loop converge',
  ];
  const legends: StageLegendItem[][] = [
    [
      { label: 'declarative file', tone: 'accent' },
      { label: 'imperative ad-hoc', tone: 'warn' },
      { label: 'API server', tone: 'ok' },
    ],
    [
      { label: 'manifest', tone: 'accent' },
      { label: 'validation gate', tone: 'ok' },
      { label: 'dry-run only', tone: 'default' },
    ],
    [
      { label: 'server-side apply', tone: 'accent' },
      { label: 'field owner', tone: 'ok' },
      { label: 'conflict', tone: 'warn' },
    ],
    [
      { label: 'watch status', tone: 'accent' },
      { label: 'ready pod', tone: 'ok' },
      { label: 'pending pod', tone: 'warn' },
    ],
    [
      { label: 'git history', tone: 'accent' },
      { label: 'rollback loop', tone: 'warn' },
      { label: 'restored pod', tone: 'ok' },
    ],
  ];

  const manifestItems = [0, 1, 2].map((i) => ({
    tone: (i === 0 ? 'accent' : 'default') as Tone,
    active: s === 0 ? true : s === 1 ? i === 1 : s === 2 ? i === 2 : s === 4 ? i === 0 : false,
  }));
  const gitItems = [0, 1, 2, 3].map((i) => ({
    tone: (i === 3 ? 'bad' : i === 2 ? 'accent' : 'default') as Tone,
    active: i === 2,
  }));

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={legends[s]}
      camera={{ pos: [10.5, 9.7, 10.5], target: [0.05, 0.4, 0.35], zoom: 44.5 }}
    >
      <FloorFrame center={[-3.3, 2.2]} size={[2.5, 1.9]} active={s === 0 || s === 1 || s === 4} />
      <FloorFrame center={[3.6, -0.9]} size={[3.2, 3.4]} active={s === 3} visible={s >= 3} />
      <FloorFrame center={[0.8, 4.1]} size={[2.4, 1.8]} active={s === 4} visible={s === 4} />

      {/* Declarative manifest file */}
      <Block
        pos={[-3.3, 0, 2.2]}
        size={[1.85, 0.14, 1.1]}
        color="#181818"
        radius={0.05}
        lift={0}
        edgeColor={s === 0 || s === 1 || s === 2 || s === 4 ? accent : COLORS.edgeDim}
      />
      <SlabStack pos={[-3.3, 0.16, 2.2]} items={manifestItems} slabSize={[1.55, 0.18, 0.92]} gap={0.07} />
      <Label
        pos={[-3.3, 1.42, 2.2]}
        text="manifest"
        sub={s === 1 ? 'to validate' : s === 2 ? 'to apply' : 'declarative file'}
        tone={s !== 3 ? 'accent' : 'default'}
        visible={s !== 3}
      />

      {/* Imperative shortcut (step 0) and validation gate (steps 1+) share a pad */}
      {s === 0 && (
        <Machine
          pos={[-0.9, 0, 2.5]}
          size={[1.36, 0.84, 1.02]}
          label="imperative"
          sub="ad-hoc mutate"
          tone="warn"
          active
          status="warn"
        />
      )}
      <HexNode
        pos={[-0.9, 0, 2.5]}
        radius={0.64}
        height={0.52}
        label="validate"
        sub={s === 1 ? 'dry-run · diff' : s === 2 ? 'schema ok' : 'validated'}
        tone={s === 1 || s === 4 ? 'accent' : 'default'}
        active={s === 1 || s === 4}
        visible={s >= 1}
        labelVisible={s === 1 || s === 2}
      />

      {/* Apply gate */}
      <Machine
        pos={[1.0, 0, 0.3]}
        size={[1.5, 0.95, 1.15]}
        label="apply"
        sub={s === 1 ? 'kubectl apply' : s === 2 ? '--server-side' : s === 3 ? 'accepted' : 're-applied'}
        tone={s === 2 || s === 4 ? 'accent' : 'default'}
        active={s === 2 || s === 4}
        status={s === 2 ? 'active' : s >= 3 ? 'ok' : 'idle'}
        visible={s >= 1}
      />

      {/* API server */}
      <Store
        pos={[0.2, 0, -2.2]}
        radius={0.7}
        height={1.42}
        label="API server"
        sub="etcd · watch"
        tone={s <= 2 ? 'accent' : 'default'}
        active={s <= 3}
        status={s <= 2 ? 'active' : 'ok'}
      />

      {/* Cluster workloads and verification (steps 3 and 4) */}
      {s >= 3 && (
        <>
          <PodNode
            pos={[3.0, 0, 0.2]}
            label="pod a"
            sub={s === 3 ? 'ready' : 'restored'}
            status="ok"
            tone="ok"
            active={s === 4}
          />
          <PodNode
            pos={[4.25, 0, -1.25]}
            label="pod b"
            sub={s === 3 ? 'Pending' : 'restored'}
            status={s === 3 ? 'warn' : 'ok'}
            tone={s === 3 ? 'warn' : 'ok'}
            active={s === 4}
          />
          <Machine
            pos={[3.0, 0, -2.0]}
            size={[1.42, 0.84, 1.06]}
            label="rollout"
            sub={s === 3 ? 'status · wait' : 'undo · healthy'}
            tone="accent"
            active
            status={s === 3 ? 'warn' : 'ok'}
          />
        </>
      )}

      {/* Versioned Git history for rollback (step 4) */}
      {s === 4 && (
        <>
          <Block
            pos={[0.8, 0, 4.1]}
            size={[1.85, 0.14, 1.05]}
            color="#181818"
            radius={0.05}
            lift={0}
            edgeColor={accent}
          />
          <SlabStack pos={[0.8, 0.16, 4.1]} items={gitItems} slabSize={[1.55, 0.18, 0.9]} gap={0.07} />
          <Label pos={[0.8, 1.45, 4.1]} text="git history" sub="commit · revert" tone="accent" />
        </>
      )}

      {/* Field ownership tokens during server-side apply (step 2) */}
      {s === 2 && (
        <>
          <Block pos={[2.0, 0, -0.8]} size={[0.6, 0.56, 0.6]} active radius={0.05}>
            <mesh position={[0, 0.57, 0]}>
              <boxGeometry args={[0.4, 0.02, 0.07]} />
              <meshBasicMaterial color={accent} />
            </mesh>
          </Block>
          <MiniLabel pos={[2.0, 0.98, -0.8]} text="platform-ci" tone="accent" />
          <Block
            pos={[3.0, 0, -0.5]}
            size={[0.6, 0.56, 0.6]}
            active
            edgeColor={COLORS.warn}
            radius={0.05}
          >
            <mesh position={[0, 0.57, 0]}>
              <boxGeometry args={[0.4, 0.02, 0.07]} />
              <meshBasicMaterial color={COLORS.warn} />
            </mesh>
          </Block>
          <MiniLabel pos={[3.0, 0.98, -0.5]} text="conflict" tone="warn" />
        </>
      )}

      {/* Imperative and declarative routes (step 0) */}
      {s === 0 && (
        <>
          <Wire
            from={[-3.3, 0.88, 2.2]}
            to={[0.2, 1.25, -2.2]}
            active
            color="#555555"
            packets={1}
            speed={0.5}
            bend={0.5}
            label="apply file"
          />
          <Wire
            from={[-0.9, 0.9, 2.5]}
            to={[0.2, 1.25, -2.2]}
            active
            color="#555555"
            packets={1}
            speed={0.55}
            bend={0.3}
            label="ad-hoc"
            labelTone="warn"
          />
        </>
      )}

      {/* Validation routes (steps 1 and 2) */}
      <Wire
        from={[-3.3, 0.88, 2.2]}
        to={[-0.9, 0.55, 2.5]}
        active={s === 1 || s === 2 || s === 4}
        visible={s >= 1}
        color="#555555"
        packets={1}
        speed={0.6}
        bend={0.28}
        label={s === 1 ? 'manifest' : undefined}
      />
      {s === 1 && (
        <Wire
          from={[-0.9, 0.55, 2.5]}
          to={[0.2, 1.25, -2.2]}
          active
          color="#555555"
          packets={1}
          speed={0.5}
          bend={0.35}
        />
      )}
      <Wire
        from={[-0.9, 0.55, 2.5]}
        to={[1.0, 0.95, 0.3]}
        active={s === 2 || s === 4}
        visible={s >= 1}
        color="#555555"
        packets={1}
        speed={0.6}
        bend={0.3}
      />
      <Wire
        from={[1.0, 1.0, 0.3]}
        to={[0.2, 1.25, -2.2]}
        active={s === 2 || s === 4}
        visible={s >= 1}
        color="#555555"
        packets={2}
        speed={0.55}
        bend={0.35}
        label={s === 2 ? 'server-side' : undefined}
      />

      {/* Field manager wires (step 2) */}
      {s === 2 && (
        <>
          <Wire
            from={[2.0, 0.58, -0.8]}
            to={[1.0, 0.95, 0.3]}
            active
            color="#555555"
            packets={1}
            speed={0.6}
            bend={0.25}
          />
          <Wire
            from={[3.0, 0.58, -0.5]}
            to={[1.0, 0.95, 0.3]}
            active
            color="#555555"
            packets={1}
            speed={0.6}
            bend={0.34}
          />
        </>
      )}

      {/* Apply → API → pods → rollout (steps 3 and 4) */}
      <Wire
        from={[0.2, 1.25, -2.2]}
        to={[3.0, 0.78, 0.2]}
        active={s === 3 || s === 4}
        visible={s >= 3}
        color="#555555"
        packets={2}
        speed={0.5}
        bend={0.35}
      />
      <Wire
        from={[0.2, 1.25, -2.2]}
        to={[4.25, 0.78, -1.25]}
        active={s === 3 || s === 4}
        visible={s >= 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.4}
      />
      <Wire
        from={[3.0, 0.78, 0.2]}
        to={[3.0, 1.05, -2.0]}
        active={s === 3 || s === 4}
        visible={s >= 3}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.25}
      />
      <Wire
        from={[4.25, 0.78, -1.25]}
        to={[3.0, 1.05, -2.0]}
        active={s === 3 || s === 4}
        visible={s >= 3}
        color="#555555"
        packets={s === 3 ? 2 : 1}
        speed={0.55}
        bend={0.2}
        label={s === 3 ? 'pending' : undefined}
        labelTone="warn"
      />

      {/* Declarative rollback loop (step 4) */}
      {s === 4 && (
        <>
          <Wire
            from={[0.8, 1.08, 4.1]}
            to={[-3.3, 0.88, 2.2]}
            active
            color="#555555"
            packets={1}
            speed={0.5}
            bend={0.4}
          />
          <Wire
            from={[3.0, 1.0, -2.0]}
            to={[0.8, 1.05, 4.1]}
            via={[2.6, 0.35, 4.2]}
            active
            color="#555555"
            packets={2}
            speed={0.45}
            label="rollback"
          />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── Observability: k8s-15-observability ───────────────────────── */

export function ObservabilityVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const captions = [
    'Four signals: events explain control-plane actions, logs capture stdout/stderr, metrics show trends, traces follow requests across services',
    'Triage with kubectl: describe the pod, read logs --previous from the crashed container, check events, then apply the fix',
    'Read the failure state: Pending, ImagePullBackOff, CrashLoopBackOff or OOMKilled (exit 137) point to different root causes',
    'metrics-server feeds kubectl top and HPA; Prometheus scrapes cAdvisor, node exporters, kube-state-metrics and app endpoints; alert on symptoms',
    'Structured logs with trace IDs plus OpenTelemetry spans correlate across services; collectors batch and export to Loki, Tempo and metrics stores',
  ];
  const legends: StageLegendItem[][] = [
    [
      { label: 'events · logs', tone: 'accent' },
      { label: 'metrics', tone: 'ok' },
      { label: 'traces', tone: 'violet' },
    ],
    [
      { label: 'kubectl probes', tone: 'accent' },
      { label: 'node logs', tone: 'ok' },
      { label: 'suspect pod', tone: 'warn' },
    ],
    [
      { label: 'triage states', tone: 'warn' },
      { label: 'fatal state', tone: 'bad' },
      { label: 'debug terminal', tone: 'accent' },
    ],
    [
      { label: 'metrics pipeline', tone: 'accent' },
      { label: 'dashboard', tone: 'ok' },
      { label: 'alert', tone: 'bad' },
    ],
    [
      { label: 'logs', tone: 'ok' },
      { label: 'traces', tone: 'violet' },
      { label: 'trace correlation', tone: 'accent' },
    ],
  ];

  const kubeletSub = [undefined, 'logs', 'events', 'cAdvisor', 'agent'][s];
  const podBStatus = s === 2 ? 'bad' : s === 1 ? 'warn' : 'ok';
  const podBSub = s === 1 ? 'suspect' : s === 2 ? 'CrashLoop' : undefined;

  const failureStates = [
    { x: 1.45, z: 1.45, text: 'CrashLoopBackOff', tone: 'bad' as const, color: COLORS.bad },
    { x: 2.55, z: 1.45, text: 'Pending', tone: 'warn' as const, color: COLORS.warn },
    { x: 1.45, z: 2.55, text: 'OOMKilled', tone: 'bad' as const, color: COLORS.bad },
    { x: 2.55, z: 2.55, text: 'ImagePullBackOff', tone: 'warn' as const, color: COLORS.warn },
  ];

  const debugRail = [
    { x: 0.2, z: 3.4, text: 'describe', tone: 'accent' as const, color: accent },
    { x: 0.9, z: 2.7, text: 'logs --prev', tone: 'accent' as const, color: accent },
    { x: 1.6, z: 2.0, text: 'events', tone: 'warn' as const, color: COLORS.warn },
    { x: 2.3, z: 1.3, text: 'fix', tone: 'ok' as const, color: COLORS.ok },
  ];

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={legends[s]}
      camera={{ pos: [10.6, 9.8, 10.6], target: [0.1, 0.45, 0.1], zoom: 45.5 }}
    >
      {/* Pod sources on the left */}
      <FloorFrame center={[-3.3, 2.3]} size={[2.7, 2.7]} active={s === 0} />
      <PodNode
        pos={[-3.8, 0, 1.8]}
        label="pod a"
        status="ok"
        tone="ok"
        active={s === 0}
      />
      <PodNode
        pos={[-2.8, 0, 2.8]}
        label="pod b"
        sub={podBSub}
        status={podBStatus}
        tone={s === 2 ? 'bad' : s === 1 ? 'warn' : 'ok'}
        active={s === 0 || s === 1 || s === 2}
      />

      {/* Collector tier */}
      <Zone pos={[-0.25, 0, 0.35]} size={[2.3, 3.8]} active={s === 0 || s === 4} />
      <Machine
        pos={[-0.2, 0, 1.6]}
        size={[1.45, 0.82, 1.08]}
        label="kubelet"
        sub={kubeletSub}
        tone={s !== 2 ? 'accent' : 'default'}
        active={s !== 2}
        status={s === 2 ? 'idle' : 'ok'}
      />
      <HexNode
        pos={[-0.5, 0, -0.9]}
        radius={0.62}
        height={0.52}
        label="OTel"
        sub="collector"
        tone={s === 0 || s === 4 ? 'accent' : 'default'}
        active={s === 0 || s === 4}
        labelVisible={s === 0 || s === 4}
      />

      {/* Backends */}
      <FloorFrame center={[3.85, -1.5]} size={[2.5, 4.8]} active={s === 3 || s === 4} />
      <Store
        pos={[4.2, 0, 0.0]}
        radius={0.56}
        height={1.05}
        label="metrics"
        sub="Prometheus"
        tone={s === 0 || s === 3 ? 'accent' : 'default'}
        active={s === 0 || s === 3}
        status={s === 3 ? 'ok' : s === 0 ? 'active' : 'idle'}
        labelVisible={s === 0 || s === 3}
        dim={s === 1 || s === 2}
      />
      <Store
        pos={[3.9, 0, -1.7]}
        radius={0.56}
        height={1.05}
        label="logs"
        sub="Loki"
        tone={s === 0 || s === 4 ? 'accent' : 'default'}
        active={s === 0 || s === 3 || s === 4}
        status={s === 0 ? 'active' : s === 3 || s === 4 ? 'ok' : 'idle'}
        labelVisible={s === 0 || s === 4}
        dim={s === 1 || s === 2}
      />
      <Store
        pos={[3.4, 0, -3.0]}
        radius={0.56}
        height={1.05}
        label="traces"
        sub="Tempo"
        tone={s === 0 || s === 4 ? 'accent' : 'default'}
        active={s === 0 || s === 4}
        status={s === 0 ? 'active' : s === 4 ? 'ok' : 'idle'}
        labelVisible={s === 0 || s === 4}
        dim={s === 1 || s === 2}
      />

      {/* Dashboard wall (metrics steps) */}
      <Block
        pos={[0.2, 0, -3.2]}
        size={[2.45, 0.1, 0.5]}
        color="#181818"
        radius={0.04}
        lift={0}
        visible={s === 3 || s === 4}
      />
      <Block
        pos={[0.2, 0.1, -3.2]}
        size={[2.2, 1.3, 0.14]}
        color={COLORS.bodyDeep}
        edgeColor={s === 3 ? accent : COLORS.edgeDim}
        radius={0.04}
        lift={0}
        visible={s === 3 || s === 4}
        dim={s === 4}
      >
        {[0.28, 0.48, 0.36, 0.62, 0.78, 0.44].map((h, i) => (
          <mesh key={i} position={[-0.78 + i * 0.29, 0.18 + h / 2, 0.085]}>
            <boxGeometry args={[0.18, h, 0.03]} />
            <meshBasicMaterial
              color={i === 4 ? COLORS.warn : i === 2 ? COLORS.bad : accent}
            />
          </mesh>
        ))}
        <mesh position={[0.86, 1.02, 0.1]}>
          <sphereGeometry args={[0.085, 14, 14]} />
          <meshBasicMaterial color={COLORS.bad} />
        </mesh>
        <mesh position={[0, 1.29, 0]}>
          <boxGeometry args={[1.9, 0.03, 0.03]} />
          <meshBasicMaterial color={s === 3 ? accent : COLORS.edgeDim} />
        </mesh>
      </Block>
      <Label
        pos={[0.2, 1.72, -3.2]}
        text="dashboard"
        sub="RED · USE"
        tone="accent"
        visible={s === 3}
      />

      {/* kubectl debug station */}
      {s >= 1 && (
        <Machine
          pos={[0.1, 0, 4.4]}
          size={[1.45, 0.84, 1.08]}
          label="kubectl"
          sub={s === 1 ? 'describe · logs' : s === 2 ? 'triage · events' : 'debug'}
          labelPos={[0.1, 1.85, 4.4]}
          tone={s <= 2 ? 'accent' : 'default'}
          active={s === 1 || s === 2}
          status={s === 1 ? 'active' : s === 2 ? 'warn' : 'idle'}
          labelVisible={s === 1 || s === 2}
          dim={s >= 3}
        />
      )}

      {/* Debugging flow rail: describe → logs --previous → events → fix (step 1) */}
      {s === 1 && (
        <>
          {debugRail.map((item) => (
            <group key={item.text}>
              <Block
                pos={[item.x, 0, item.z]}
                size={[0.48, 0.45, 0.48]}
                radius={0.05}
                lift={0}
                edgeColor={item.color}
              >
                <mesh position={[0, 0.458, 0]}>
                  <boxGeometry args={[0.3, 0.02, 0.48]} />
                  <meshBasicMaterial color={item.color} />
                </mesh>
              </Block>
              <MiniLabel pos={[item.x, 0.74, item.z]} text={item.text} tone={item.tone} />
            </group>
          ))}
        </>
      )}

      {/* Common failure states (step 2) */}
      {s === 2 && (
        <>
          <FloorFrame center={[2.0, 2.0]} size={[2.5, 2.5]} color="#5c3a3a" />
          {failureStates.map((item) => (
            <group key={item.text}>
              <Block
                pos={[item.x, 0, item.z]}
                size={[0.72, 0.5, 0.72]}
                radius={0.05}
                edgeColor={item.color}
              >
                <mesh position={[0, 0.508, 0]}>
                  <boxGeometry args={[0.48, 0.02, 0.08]} />
                  <meshBasicMaterial color={item.color} />
                </mesh>
              </Block>
              <MiniLabel pos={[item.x, 0.78, item.z]} text={item.text} tone={item.tone} />
            </group>
          ))}
        </>
      )}

      {/* Signal paths to collectors and backends */}
      <Wire
        from={[-3.4, 0.55, 1.8]}
        to={[-0.95, 0.55, 1.65]}
        active={s === 0 || s === 4}
        visible={s === 0 || s === 4}
        color="#555555"
        packets={2}
        speed={0.5}
        bend={0.22}
        label={s === 0 ? 'logs' : undefined}
        labelAt={0.35}
      />
      <Wire
        from={[-2.55, 0.55, 2.7]}
        to={[-0.95, 0.5, 2.05]}
        active={s === 0 || s === 1 || s === 2}
        visible={s === 0 || s === 1 || s === 2}
        color="#555555"
        packets={2}
        speed={0.5}
        bend={0.25}
        label={s === 0 ? 'events' : undefined}
      />
      <Wire
        from={[0.3, 0.55, 1.85]}
        to={[4.2, 0.78, 0.0]}
        active={s === 0 || s === 3}
        visible={s === 0 || s === 3}
        color="#555555"
        packets={2}
        speed={0.45}
        bend={0.35}
        label={s === 0 ? 'metrics' : s === 3 ? 'scrape' : undefined}
      />
      <Wire
        from={[0.0, 0.55, 1.95]}
        to={[3.9, 0.78, -1.7]}
        active={s === 0 || s === 3 || s === 4}
        visible={s === 0 || s === 3 || s === 4}
        color="#555555"
        packets={2}
        speed={0.45}
        bend={0.45}
      />
      <Wire
        from={[-2.55, 0.55, 2.55]}
        to={[-0.85, 0.55, -0.65]}
        active={s === 0 || s === 4}
        visible={s === 0 || s === 4}
        color="#555555"
        packets={2}
        speed={0.45}
        bend={0.35}
        label={s === 0 ? 'traces' : undefined}
        labelAt={0.45}
      />
      <Wire
        from={[-0.05, 0.55, -0.55]}
        to={[3.4, 0.78, -3.0]}
        active={s === 0 || s === 4}
        visible={s === 0 || s === 4}
        color="#555555"
        packets={2}
        speed={0.5}
        bend={0.3}
        label={s === 4 ? 'spans' : undefined}
      />
      <Wire
        from={[4.2, 0.85, 0.0]}
        to={[0.9, 0.9, -3.1]}
        active={s === 3}
        visible={s === 3}
        color="#555555"
        packets={2}
        speed={0.55}
        bend={0.35}
        label="query"
      />
      <Wire
        from={[3.9, 1.05, -1.7]}
        to={[3.4, 1.05, -3.0]}
        active={s === 4}
        visible={s === 4}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.3}
      />

      {/* kubectl probing and log retrieval (step 1) */}
      {s === 1 && (
        <>
          <Wire
            from={[0.1, 0.95, 3.95]}
            to={[-2.55, 0.45, 2.8]}
            active
            color="#555555"
            packets={2}
            speed={0.55}
            bend={0.45}
          />
          <Wire
            from={[-0.1, 0.55, 2.15]}
            to={[0.25, 0.95, 3.9]}
            active
            color="#555555"
            packets={2}
            speed={0.5}
            bend={0.25}
          />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── GitOps: k8s-17-delivery ───────────────────────── */

export function GitopsVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const captions = [
    'Git holds desired state, reviewed and versioned like code; a controller inside the cluster pulls it, diffs and syncs toward the cluster',
    'The controller renders overlays or charts, applies manifests, prunes deleted objects and reports Synced and Healthy status',
    'A manual edit creates drift; with automated sync and self-heal the controller reverts it to the committed state — ignore fields owned by other controllers',
    'Progressive delivery sends a small slice of traffic to canary pods, watches error rate and latency, then raises the weight step by step',
    'Failed analysis aborts the rollout: traffic returns to stable, the controller reverts the rollout, and a Git revert keeps recovery auditable',
  ];
  const legends: StageLegendItem[][] = [
    [
      { label: 'git desired state', tone: 'accent' },
      { label: 'review pipeline', tone: 'ok' },
      { label: 'controller pull', tone: 'blue' },
    ],
    [
      { label: 'sync', tone: 'accent' },
      { label: 'healthy', tone: 'ok' },
      { label: 'prune', tone: 'default' },
    ],
    [
      { label: 'drift', tone: 'warn' },
      { label: 'self-heal', tone: 'accent' },
      { label: 'committed state', tone: 'ok' },
    ],
    [
      { label: 'stable v1', tone: 'ok' },
      { label: 'canary v2', tone: 'accent' },
      { label: 'traffic split', tone: 'warn' },
    ],
    [
      { label: 'analysis', tone: 'bad' },
      { label: 'rollback', tone: 'warn' },
      { label: 'stable traffic', tone: 'ok' },
    ],
  ];

  const gitItems = [0, 1, 2, 3].map((i) => ({
    tone: (s === 4 && i === 3 ? 'bad' : s === 4 && i === 2 ? 'accent' : i === 3 ? 'accent' : 'default') as Tone,
    active: s === 4 ? i === 2 : i === 3,
  }));

  const controllerSub = ['pull · diff', 'diff · sync', 'detect · heal', 'sync ready', 'revert'][s];
  const controllerActive = s === 0 || s === 1 || s === 2 || s === 4;
  const controllerStatus = s === 2 || s === 4 ? 'warn' : s === 3 ? 'ok' : 'active';

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={legends[s]}
      camera={{ pos: [10.5, 9.7, 10.5], target: [0.15, 0.45, 0.15], zoom: 46 }}
    >
      <FloorFrame center={[-3.5, 1.7]} size={[2.4, 2.0]} active={s === 0 || s === 4} />
      <FloorFrame center={[3.2, 0]} size={[3.6, 4.6]} active={s >= 1} visible={s >= 1} />
      <FloorFrame
        center={[-0.5, 3.5]}
        size={[2.2, 1.8]}
        active={s === 2 || s === 4}
        visible={s === 2 || s === 4}
      />

      {/* Git commit stack */}
      <Block
        pos={[-3.5, 0, 1.7]}
        size={[1.95, 0.16, 1.15]}
        color="#181818"
        radius={0.05}
        lift={0}
        edgeColor={s === 0 || s === 4 ? accent : COLORS.edgeDim}
      />
      <SlabStack pos={[-3.5, 0.16, 1.7]} items={gitItems} slabSize={[1.65, 0.19, 0.95]} gap={0.08} />
      <Label
        pos={[-3.5, 1.56, 1.7]}
        text="git repo"
        sub={s === 4 ? 'revert commit' : 'desired state'}
        tone={s === 0 || s === 4 ? 'accent' : 'default'}
      />

      {/* CI / review gate */}
      <Machine
        pos={[-1.8, 0, -0.8]}
        size={[1.35, 0.8, 1.0]}
        label="CI"
        sub={s === 0 ? 'review · render' : s === 1 ? 'checks pass' : s === 2 ? 'bypassed' : 'checks pass'}
        tone={s === 0 ? 'accent' : 'default'}
        active={s === 0}
        status={s === 0 ? 'active' : s === 1 ? 'ok' : 'idle'}
        dim={s >= 2}
        labelVisible={s <= 2}
      />

      {/* GitOps controller */}
      <Machine
        pos={[0.7, 0, 0.3]}
        size={[1.55, 0.98, 1.2]}
        label="gitops"
        sub={controllerSub}
        tone={controllerActive ? 'accent' : 'default'}
        active={controllerActive}
        status={controllerStatus}
      />

      {/* Cluster API server */}
      <Store
        pos={[0.5, 0, -2.4]}
        radius={0.7}
        height={1.4}
        label="API server"
        sub="cluster state"
        tone={s === 0 || s === 1 ? 'accent' : 'default'}
        active={s === 0 || s === 1 || s === 2 || s === 4}
        status={s === 2 || s === 4 ? 'warn' : s <= 1 ? 'active' : 'ok'}
      />

      {/* Stable workload group */}
      <Zone
        pos={[2.9, 0, 1.0]}
        size={[2.2, 1.7]}
        active={s === 1 || s === 4}
        visible={s >= 1}
      />
      <Label
        pos={[2.6, 1.05, 1.7]}
        text="stable v1"
        tone={s === 3 ? 'default' : 'ok'}
        visible={s >= 1}
      />
      {s >= 1 && (
        <>
          <PodNode
            pos={[3.1, 0, 1.1]}
            size={[0.55, 0.5, 0.55]}
            status="ok"
            tone={s === 2 ? 'warn' : 'ok'}
            active={s === 1 || s === 4}
          />
          <PodNode
            pos={[3.5, 0, 0.3]}
            size={[0.55, 0.5, 0.55]}
            status={s === 2 ? 'warn' : 'ok'}
            tone={s === 2 ? 'warn' : 'ok'}
            active={s === 1 || s === 4}
          />
        </>
      )}

      {/* Canary workload group */}
      <Zone
        pos={[3.75, 0, -1.05]}
        size={[1.9, 1.5]}
        active={s === 3}
        visible={s >= 3}
        dim={s === 4}
      />
      <Label
        pos={[4.0, 1.1, -1.05]}
        text="canary v2"
        tone="accent"
        visible={s === 3}
      />
      {s >= 3 && (
        <>
          <PodNode
            pos={[3.3, 0, -0.9]}
            size={[0.55, 0.5, 0.55]}
            status={s === 4 ? 'idle' : 'ok'}
            tone="accent"
            active={s === 3}
            dim={s === 4}
          />
          <PodNode
            pos={[4.15, 0, -1.35]}
            size={[0.55, 0.5, 0.55]}
            status={s === 4 ? 'idle' : 'ok'}
            tone="accent"
            active={s === 3}
            dim={s === 4}
          />
        </>
      )}

      {/* Traffic gateway */}
      <HexNode
        pos={[1.9, 0, -0.5]}
        radius={0.58}
        height={0.52}
        label="gateway"
        sub={s === 3 ? 'canary 10%' : s === 4 ? 'stable only' : 'traffic in'}
        tone="accent"
        active={s === 3 || s === 4}
        visible={s >= 3}
      />

      {/* Metrics store and analysis/rollback */}
      <Store
        pos={[2.2, 0, -2.8]}
        radius={0.58}
        height={1.1}
        label="metrics"
        sub="error · latency"
        tone={s >= 3 ? 'accent' : 'default'}
        active={s === 3 || s === 4}
        status={s === 3 ? 'ok' : s === 4 ? 'warn' : 'idle'}
        visible={s >= 3}
      />

      {s === 2 && (
        <Machine
          pos={[-0.5, 0, 3.5]}
          size={[1.35, 0.82, 1.05]}
          label="hotfix"
          sub="manual edit"
          tone="warn"
          active
          status="warn"
        />
      )}
      {s === 4 && (
        <Machine
          pos={[-0.5, 0, 3.5]}
          size={[1.35, 0.82, 1.05]}
          label="analysis"
          sub="abort"
          tone="accent"
          active
          status="bad"
        />
      )}

      {/* Git → CI → controller → API wires */}
      <Wire
        from={[-3.5, 1.15, 1.7]}
        to={[-1.8, 0.9, -0.8]}
        active={s === 0 || s === 1}
        visible={s <= 2}
        color="#555555"
        packets={1}
        speed={0.55}
        bend={0.35}
      />
      <Wire
        from={[-1.8, 0.9, -0.8]}
        to={[0.7, 1.05, 0.3]}
        active={s === 0 || s === 1}
        visible={s <= 2}
        color="#555555"
        packets={2}
        speed={0.55}
        bend={0.35}
      />
      <Wire
        from={[0.7, 1.05, 0.3]}
        to={[0.5, 1.25, -2.4]}
        active={s === 0 || s === 1 || s === 2 || s === 4}
        visible={s !== 3}
        color="#555555"
        packets={2}
        speed={s === 4 ? 0.45 : 0.55}
        bend={0.5}
        label={s === 0 ? 'diff' : s === 1 ? 'sync' : s === 2 ? 'self-heal' : undefined}
      />

      {/* API → workloads */}
      <Wire
        from={[0.5, 1.2, -2.4]}
        to={[3.5, 0.55, 0.3]}
        active={s === 1 || s === 4}
        visible={s >= 1}
        color="#555555"
        packets={2}
        speed={0.5}
        bend={0.35}
        label={s === 1 ? 'apply' : undefined}
      />
      {s === 3 && (
        <Wire
          from={[0.5, 1.2, -2.4]}
          to={[4.15, 0.55, -1.35]}
          active
          color="#555555"
          packets={2}
          speed={0.5}
          bend={0.4}
        />
      )}

      {/* Drift / self-heal (step 2) */}
      {s === 2 && (
        <>
          <Wire
            from={[-0.5, 0.85, 3.5]}
            to={[0.5, 1.2, -2.4]}
            via={[-2.0, 0.6, 0.5]}
            active
            color="#555555"
            packets={2}
            speed={0.5}
            label="drift"
            labelAt={0.35}
            labelTone="warn"
          />
        </>
      )}

      {/* Gateway traffic split (steps 3 and 4) */}
      <Wire
        from={[2.15, 0.45, -0.35]}
        to={[3.3, 0.45, 0.7]}
        active={s === 3 || s === 4}
        visible={s >= 3}
        color="#555555"
        packets={5}
        speed={0.55}
        bend={0.3}
        label={s === 3 ? '90%' : s === 4 ? '100%' : undefined}
        labelTone={s === 4 ? 'ok' : undefined}
      />
      <Wire
        from={[2.35, 0.45, -0.75]}
        to={[3.7, 0.45, -1.05]}
        active={s === 3}
        visible={s >= 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.25}
        label={s === 3 ? '10%' : undefined}
        labelAt={0.4}
        labelTone="warn"
      />

      {/* Pod metrics → dashboard query (steps 3 and 4) */}
      <Wire
        from={[3.5, 0.62, 0.3]}
        to={[2.2, 0.85, -2.8]}
        active={s === 3 || s === 4}
        visible={s >= 3}
        color="#555555"
        packets={2}
        speed={0.5}
        bend={0.35}
      />
      <Wire
        from={[4.15, 0.62, -1.35]}
        to={[2.2, 0.85, -2.8]}
        active={s === 3}
        visible={s >= 3}
        color="#555555"
        packets={1}
        speed={0.5}
        bend={0.3}
      />

      {/* Analysis query and rollback loop (step 4) */}
      {s === 4 && (
        <>
          <Wire
            from={[2.2, 1.0, -2.8]}
            to={[-0.5, 0.9, 3.5]}
            via={[2.6, 0.35, 4.2]}
            active
            color="#555555"
            packets={2}
            speed={0.45}
            bend={0.3}
          />
          <Wire
            from={[-0.5, 0.95, 3.5]}
            to={[0.7, 1.05, 0.3]}
            active
            color="#555555"
            packets={2}
            speed={0.5}
            bend={0.3}
            label="rollback"
            labelAt={0.6}
            labelTone="warn"
          />
        </>
      )}
    </Stage>
  );
}
