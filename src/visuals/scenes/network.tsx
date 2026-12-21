import {
  Block,
  CellRow,
  COLORS,
  FloorFrame,
  HexNode,
  Machine,
  MiniLabel,
  PodNode,
  SlabStack,
  Stage,
  Store,
  Wire,
  Zone,
} from '../engine';
import type { VisualProps } from '../registry';

const clamp = (step: number, max: number) => Math.max(0, Math.min(max, step));

const CAMERA = {
  pos: [10, 9, 10] as [number, number, number],
  target: [0, 0.4, 0] as [number, number, number],
  zoom: 52,
};

/* ───────────────────────── Services ───────────────────────── */

export function ServiceVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'A Service gives ephemeral pods one stable ClusterIP and DNS name, selecting ready backends by label and forwarding L4 flows to the target port',
    'The EndpointSlice controller tracks matching pods: ready pods get endpoints, while unready pods stay listed but receive no normal traffic',
    'kube-proxy watches Services and EndpointSlices and programs node rules that DNAT each connection from the virtual IP to a backend pod IP',
    'ClusterIP stays internal, NodePort opens a port on every node, LoadBalancer adds an external LB, and a headless Service returns pod IPs through DNS',
    'Debug in order: selector matches labels, targetPort matches the container port, and EndpointSlices list ready backends — empty endpoints mean a mismatch or failing readiness',
  ][s];

  const unready = s === 1 || s === 2 || s === 4;
  const clientActive = s === 0 || s === 1 || s === 2 || s === 4;
  const p1Active = s === 0 || s === 2 || s === 4;
  const p2Active = s === 3;
  const p3Active = s === 1 || s === 2 || s === 3 || s === 4;
  const lbActive = s === 3;

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'traffic path', tone: 'accent' },
        { label: 'ready endpoint', tone: 'ok' },
        { label: 'not ready', tone: 'warn' },
        { label: 'external entry', tone: 'blue' },
      ]}
      camera={CAMERA}
    >
      <FloorFrame center={[0, 0.2]} size={[9.2, 7.6]} />

      {/* client */}
      <Machine
        pos={[-3.6, 0, 1.9]}
        size={[1.35, 0.76, 0.95]}
        label="client"
        sub="curl web:80"
        tone={s === 0 ? 'accent' : 'blue'}
        active={s === 0}
        status={s === 0 ? 'active' : 'idle'}
      />

      {/* Service VIP / headless */}
      <HexNode
        pos={[0.6, 0, 1.0]}
        radius={0.78}
        height={0.58}
        label={s === 3 ? 'headless svc' : 'Service VIP'}
        sub={
          s === 3
            ? 'ClusterIP: None'
            : s === 4
              ? 'app=web :80'
              : '10.96.0.10'
        }
        tone={s === 4 ? 'warn' : 'accent'}
        labelTone={s === 4 ? 'warn' : s === 3 ? 'ok' : 'accent'}
        active={s === 0 || s === 1 || s === 3}
      />

      {/* LoadBalancer external entry */}
      <HexNode
        pos={[-3.7, 0, -1.2]}
        radius={0.7}
        height={0.56}
        label="LoadBalancer"
        sub="NodePort :30080"
        tone="blue"
        labelTone="accent"
        active={lbActive}
        visible={s === 3}
      />

      {/* kube-proxy node agent */}
      <Machine
        pos={[-0.4, 0, -2.9]}
        size={[1.45, 0.82, 1.0]}
        label="kube-proxy"
        sub={s === 2 ? 'DNAT rules' : 'node dataplane'}
        tone={s === 2 ? 'accent' : 'default'}
        active={s === 2}
        status={s === 2 ? 'active' : 'idle'}
        dim={s !== 2 && s !== 4}
      />

      {/* node rules / debug checks */}
      <SlabStack
        pos={[-1.2, 0, -1.4]}
        slabSize={[1.45, 0.15, 0.75]}
        gap={0.06}
        visible={s === 2 || s === 4}
        label={s === 2 ? 'node rules' : s === 4 ? 'service checks' : undefined}
        items={
          s === 4
            ? [
                { label: 'selector app=web', tone: 'ok' },
                { label: 'targetPort 8080', tone: 'ok' },
                { label: 'ready: false', tone: 'warn' },
              ]
            : [
                { label: 'match :80', tone: 'accent', active: s === 2 },
                { label: 'DNAT pod IP', tone: 'accent', active: s === 2 },
              ]
        }
      />

      {/* pod zone */}
      <Zone pos={[2.6, 0, 0.45]} size={[3.6, 5.0]} />
      <PodNode
        pos={[2.1, 0.12, -1.15]}
        label="web-1"
        sub="10.1.7"
        status={p1Active ? 'active' : 'ok'}
        active={p1Active}
      />
      <PodNode
        pos={[3.2, 0.12, 0.35]}
        label="web-2"
        sub={unready ? 'unready' : '10.2.9'}
        status={unready ? 'warn' : p2Active ? 'active' : 'ok'}
        labelTone={unready ? 'warn' : p2Active ? 'accent' : undefined}
        active={p2Active}
      />
      <PodNode
        pos={[2.0, 0.12, 1.85]}
        label="web-3"
        sub="10.3.1"
        status={p3Active ? 'active' : 'ok'}
        active={p3Active}
      />

      {/* EndpointSlice strip */}
      <CellRow
        start={[-1.1, 0, 3.45]}
        count={3}
        values={['10.1.7', '10.2.9', '10.3.1']}
        active={unready ? [0, 2] : [0, 1, 2]}
        ghost={unready ? [1] : []}
        size={[0.62, 0.5, 0.62]}
        gap={0.2}
        label="EndpointSlice"
      />

      {/* traffic wires */}
      <Wire
        from={[-2.9, 0.5, 1.82]}
        to={[-0.15, 0.5, 1.15]}
        active={clientActive}
        packets={1}
        speed={0.5}
        bend={0.35}
        color="#555555"
        label={s === 0 ? 'ClusterIP :80' : undefined}
        labelAt={0.32}
        labelTone="accent"
      />
      <Wire
        from={[1.05, 0.5, 0.36]}
        to={[1.72, 0.55, -0.78]}
        active={p1Active}
        packets={1}
        speed={0.58}
        bend={0.26}
        color="#555555"
      />
      <Wire
        from={[1.36, 0.5, 0.81]}
        to={[2.76, 0.55, 0.45]}
        active={p2Active}
        packets={1}
        speed={0.58}
        bend={0.26}
        color="#555555"
      />
      <Wire
        from={[1.27, 0.5, 1.41]}
        to={[1.65, 0.55, 1.55]}
        active={p3Active}
        packets={1}
        speed={0.62}
        bend={0.18}
        color="#555555"
      />

      {/* NodePort / LoadBalancer path */}
      <Wire
        from={[-3.65, 0.5, 1.35]}
        to={[-3.75, 0.55, -0.5]}
        active={lbActive}
        packets={1}
        speed={0.5}
        bend={0.45}
        color="#555555"
        visible={s === 3}
      />
      <Wire
        from={[-3.08, 0.55, -0.88]}
        to={[-0.1, 0.55, 0.66]}
        active={lbActive}
        packets={1}
        speed={0.5}
        bend={0.45}
        color="#555555"
        visible={s === 3}
      />
    </Stage>
  );
}

/* ───────────────────────── Ingress + Gateway ───────────────────────── */

export function IngressVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'Services forward L4 flows, while Ingress and the Gateway API route L7 HTTP by host, path or header and terminate TLS at the edge — the controller is the real data plane',
    'An Ingress maps host and path rules to backend Services and ports with a pathType; requests matching no rule fall to the defaultBackend, and TLS Secrets are referenced by name',
    'The ingress controller watches Ingress, Services, EndpointSlices and Secrets, renders its proxy config and reloads it — an unready backend returns 502 or 503 while an unhandled class is ignored',
    'TLS terminates at the edge using the certificate and key in the referenced Secret; the proxy forwards plain HTTP to the Service unless backend TLS is configured, and rotation reloads the cert',
    'Gateway API splits the model into GatewayClass, Gateway listeners and HTTPRoute rules with weighted backends and explicit cross-namespace ReferenceGrants',
  ][s];

  const apiActive = s === 0 || s === 1 || s === 2 || s === 4;
  const webActive = true;
  const webBActive = s === 4;

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'L7 proxy', tone: 'accent' },
        { label: 'L4 Service', tone: 'blue' },
        { label: 'TLS edge', tone: 'ok' },
        { label: 'unready backend', tone: 'bad' },
      ]}
      camera={CAMERA}
    >
      <FloorFrame center={[0.1, 0.25]} size={[9.0, 7.4]} />

      {/* client */}
      <Machine
        pos={[-3.7, 0, 1.7]}
        size={[1.35, 0.76, 0.95]}
        label="client"
        sub={s === 3 ? 'https :443' : 'http :80'}
        tone={s === 3 ? 'ok' : 'blue'}
        active={s === 0 || s === 3}
        status={s === 0 || s === 3 ? 'active' : 'idle'}
      />

      {/* Ingress controller (proxy/gateway) */}
      <HexNode
        pos={[-0.2, 0, 0.3]}
        radius={0.88}
        height={0.66}
        label={s === 4 ? 'Gateway' : 'Ingress L7'}
        sub={
          s === 0
            ? 'L7 HTTP routing'
            : s === 1
              ? 'app.example.com'
              : s === 2
                ? 'nginx proxy'
                : s === 3
                  ? 'TLS :443'
                  : 'GatewayClass'
        }
        tone={s === 4 ? 'violet' : s === 3 ? 'ok' : 'accent'}
        labelTone={s === 3 ? 'ok' : 'accent'}
        active={s === 0 || s === 3 || s === 4}
      />

      {/* controller/watch plane */}
      <Machine
        pos={[-1.2, 0, -3.1]}
        size={[1.5, 0.84, 1.05]}
        label="controller"
        sub={s === 2 ? 'watch → reload' : 'data plane'}
        tone={s === 2 ? 'accent' : 'default'}
        active={s === 2}
        status={s === 2 ? 'active' : 'idle'}
        visible={s === 0 || s === 2}
      />

      {/* TLS Secret */}
      <Store
        pos={[-2.6, 0, -2.4]}
        radius={0.52}
        height={0.9}
        label="TLS Secret"
        sub="tls.crt/key"
        tone="ok"
        status={s === 3 ? 'ok' : 'idle'}
        active={s === 3}
        visible={s === 3}
      />

      {/* path rules / TLS / HTTPRoute slabs */}
      <SlabStack
        pos={[-1.7, 0, 1.1]}
        slabSize={[1.8, 0.15, 0.76]}
        gap={0.06}
        visible={s === 1 || s === 3 || s === 4}
        label={
          s === 1
            ? 'Ingress rules'
            : s === 3
              ? 'TLS at edge'
              : s === 4
                ? 'HTTPRoute'
                : undefined
        }
        items={
          s === 1
            ? [
                { label: '/api → api:80', tone: 'accent', active: true },
                { label: '/ → web:80', tone: 'blue' },
              ]
            : s === 3
              ? [
                  { label: 'terminate TLS', tone: 'ok', active: true },
                  { label: 'plain HTTP → svc', tone: 'blue' },
                ]
              : [
                  { label: '/api → api:80', tone: 'accent', active: true },
                  { label: '/ → web 80/20', tone: 'blue' },
                ]
        }
      />

      {/* Services */}
      <HexNode
        pos={[1.9, 0, -1.2]}
        radius={0.7}
        height={0.56}
        label="api svc"
        sub="ClusterIP"
        tone="blue"
        labelTone={apiActive ? 'accent' : 'default'}
        active={apiActive}
      />
      <HexNode
        pos={[2.2, 0, 1.3]}
        radius={0.7}
        height={0.56}
        label="web svc"
        sub="ClusterIP"
        tone="blue"
        labelTone={webActive ? 'accent' : 'default'}
        active={webActive}
      />

      {/* pods */}
      <PodNode
        pos={[3.3, 0, -1.6]}
        label="api-a"
        sub="10.0.1.7"
        status={apiActive ? 'active' : 'ok'}
        active={apiActive}
      />
      <PodNode
        pos={[3.45, 0, 0.5]}
        label="web-a"
        sub="10.0.2.4"
        status={webActive ? 'active' : 'ok'}
        active={webActive}
      />
      <PodNode
        pos={[3.7, 0, 1.9]}
        label="web-b"
        sub={s === 2 ? 'unready' : '10.0.2.9'}
        status={s === 2 ? 'bad' : webBActive ? 'active' : 'ok'}
        labelTone={s === 2 ? 'bad' : webBActive ? 'accent' : undefined}
        active={webBActive}
        visible={s !== 3}
      />

      {/* client → proxy */}
      <Wire
        from={[-2.95, 0.52, 1.75]}
        to={[-0.95, 0.55, 0.55]}
        active={true}
        packets={1}
        speed={0.55}
        bend={0.35}
        color="#555555"
        label={s === 3 ? 'TLS :443' : undefined}
        labelAt={0.32}
        labelTone="ok"
      />

      {/* proxy → Services */}
      <Wire
        from={[0.52, 0.5, -0.21]}
        to={[1.33, 0.5, -0.79]}
        active={apiActive}
        packets={1}
        speed={0.58}
        bend={0.28}
        color="#555555"
      />
      <Wire
        from={[0.61, 0.5, 0.64]}
        to={[1.55, 0.5, 1.03]}
        active={webActive}
        packets={1}
        speed={0.58}
        bend={0.28}
        color="#555555"
        label={s === 3 ? 'HTTP :80' : undefined}
        labelAt={0.3}
        labelTone="default"
      />

      {/* Services → pods */}
      <Wire
        from={[2.57, 0.48, -1.39]}
        to={[2.92, 0.5, -1.51]}
        active={apiActive}
        packets={1}
        speed={0.62}
        bend={0.16}
        color="#555555"
      />
      <Wire
        from={[2.79, 0.48, 0.92]}
        to={[3.07, 0.5, 0.75]}
        active={webActive}
        packets={1}
        speed={0.62}
        bend={0.14}
        color="#555555"
      />
      <Wire
        from={[2.85, 0.46, 1.56]}
        to={[3.3, 0.5, 1.66]}
        active={webBActive}
        packets={1}
        speed={0.62}
        bend={0.16}
        color="#555555"
        visible={s !== 3}
      />

      {/* controller programs proxy */}
      <Wire
        from={[-1.0, 0.62, -2.55]}
        to={[-0.45, 0.58, -0.54]}
        active={s === 2}
        packets={1}
        speed={0.5}
        bend={0.38}
        color="#555555"
        label={s === 2 ? 'reload config' : undefined}
        labelTone="accent"
        visible={s === 2}
      />

      {/* TLS Secret → proxy */}
      <Wire
        from={[-2.25, 0.52, -2.0]}
        to={[-0.78, 0.52, -0.36]}
        active={s === 3}
        packets={1}
        speed={0.45}
        bend={0.35}
        color="#555555"
        visible={s === 3}
      />
    </Stage>
  );
}

/* ───────────────────────── Pod network + DNS + policy ───────────────────────── */

export function NetworkVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 5);
  const caption = [
    'Every pod gets a unique IP on a flat network: pods reach each other directly without NAT whether or not they share a node, and the CNI plugin implements the datapath',
    'On one node veth pairs bridge traffic locally; across nodes overlay CNIs encapsulate pod packets in a tunnel while native-routing CNIs advertise pod CIDRs',
    'CoreDNS, exposed through the kube-dns Service, resolves api.checkout.svc.cluster.local to the Service ClusterIP using the pod search domains',
    'Service traffic is DNATed by node rules from the virtual ClusterIP to a ready backend pod IP per connection, and conntrack pins long-lived flows to one pod',
    'A NetworkPolicy selecting api for Ingress and Egress isolates it: only listed rules pass — web may call api:8080, api may reach db:5432 and DNS, and all other flows are denied',
    'Once egress policy is enforced, explicitly allow DNS on UDP and TCP 53 or Service names break; route internet-bound traffic through an egress gateway or firewall with ipBlock rules',
  ][s];

  const showCni = s === 0 || s === 1;
  const showDns = s === 2 || s === 5;
  const showSvc = s === 2 || s === 3;
  const showPolicy = s === 4 || s === 5;
  const showEgress = s === 5;

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'allowed path', tone: 'accent' },
        { label: 'denied', tone: 'bad' },
        { label: 'pod network', tone: 'blue' },
        { label: 'DNS / Service', tone: 'ok' },
      ]}
      camera={CAMERA}
    >
      <FloorFrame center={[-0.1, 0.1]} size={[8.8, 7.6]} />
      <FloorFrame
        center={[-2.0, 1.4]}
        size={[3.0, 2.8]}
        label="node-a"
        active={s === 0 || s === 1}
      />
      <FloorFrame
        center={[1.8, -1.6]}
        size={[3.4, 2.8]}
        label="node-b"
        active={s === 0 || s === 1}
      />
      <Zone pos={[-2.0, 0, 1.4]} size={[2.6, 2.4]} />
      <Zone pos={[1.8, 0, -1.6]} size={[2.8, 2.4]} />

      {/* pods */}
      <PodNode
        pos={[-2.8, 0.12, 2.15]}
        label="web"
        sub="10.244.1.7"
        labelVisible={s !== 5}
        status={s <= 1 || s === 2 || s === 3 || s === 4 ? 'active' : 'ok'}
        active={s === 0 || s === 1 || s === 2 || s === 3 || s === 4}
      />
      <PodNode
        pos={[-0.95, 0.12, 1.15]}
        label="api"
        sub="10.244.1.8"
        status={s === 3 || s === 4 || s === 5 ? 'active' : 'ok'}
        labelTone={s >= 3 ? 'accent' : undefined}
        active={s === 3 || s === 4 || s === 5}
      />
      <PodNode
        pos={[2.6, 0.12, -2.15]}
        label="db"
        sub="10.244.2.9"
        labelVisible={s !== 5}
        status={s === 0 || s === 1 || s === 4 || s === 5 ? 'active' : 'ok'}
        active={s === 0 || s === 1 || s === 4 || s === 5}
      />
      <PodNode
        pos={[0.6, 0.12, -0.7]}
        label="other"
        sub="10.244.2.10"
        labelVisible={s !== 5}
        status={s === 4 ? 'bad' : s === 0 || s === 1 ? 'ok' : 'idle'}
        labelTone={s === 4 ? 'bad' : undefined}
        active={s === 0 || s === 1}
      />

      {/* CNI */}
      <HexNode
        pos={[-0.6, 0, -2.1]}
        radius={0.72}
        height={0.58}
        label="CNI"
        sub="veth · tunnel"
        tone="blue"
        labelTone={showCni ? 'accent' : 'default'}
        active={showCni}
        visible={showCni}
      />

      {/* CoreDNS */}
      <HexNode
        pos={[1.0, 0, 1.6]}
        radius={0.72}
        height={0.58}
        label="CoreDNS"
        sub={s === 2 ? 'api.checkout' : 'kube-dns :53'}
        tone="ok"
        labelTone={showDns ? 'accent' : 'default'}
        active={showDns}
        visible={showDns}
      />

      {/* Service VIP */}
      <HexNode
        pos={[2.4, 0, 3.0]}
        radius={0.72}
        height={0.56}
        label="api svc"
        sub="10.96.0.20"
        tone="blue"
        labelTone={showSvc ? 'accent' : 'default'}
        active={showSvc}
        visible={showSvc}
      />

      {/* NetworkPolicy gate */}
      <HexNode
        pos={[-0.3, 0, 3.4]}
        radius={0.72}
        height={0.58}
        label="policy"
        sub={s === 4 ? 'isolate api' : 'egress rules'}
        tone={s === 5 ? 'blue' : 'warn'}
        labelTone={s === 5 ? 'accent' : 'warn'}
        active={showPolicy}
        visible={showPolicy}
      />

      {/* egress gateway */}
      <Machine
        pos={[3.4, 0, 0.5]}
        size={[1.25, 0.74, 0.9]}
        label="egress gw"
        sub="ipBlock · NAT"
        tone="blue"
        active={showEgress}
        status={showEgress ? 'active' : 'idle'}
        visible={showEgress}
      />

      {/* policy rule slabs */}
      <SlabStack
        pos={[2.9, 0, 3.3]}
        slabSize={[2.0, 0.15, 0.74]}
        gap={0.08}
        visible={showPolicy}
        items={
          s === 4
            ? [
                { label: 'ingress web→api', tone: 'ok', active: true },
                { label: 'egress api→db', tone: 'ok', active: true },
                { label: 'egress dns :53', tone: 'blue' },
              ]
            : [
                { label: 'egress db:5432', tone: 'ok', active: true },
                { label: 'egress ipBlock', tone: 'blue' },
              ]
        }
      />

      {/* same-node pod path */}
      <Wire
        from={[-2.42, 0.5, 2.0]}
        to={[-1.32, 0.5, 1.34]}
        active={s === 0 || s === 1 || s === 4}
        packets={1}
        speed={0.62}
        bend={0.28}
        color="#555555"
      />

      {/* cross-node tunnel through CNI */}
      <Wire
        from={[-2.62, 0.5, 1.8]}
        to={[-0.93, 0.5, -1.46]}
        active={s === 0 || s === 1}
        packets={1}
        speed={0.45}
        bend={0.45}
        color="#555555"
        visible={s === 0 || s === 1}
      />
      <Wire
        from={[0.12, 0.5, -2.11]}
        to={[2.18, 0.5, -2.13]}
        active={s === 0 || s === 1}
        packets={1}
        speed={0.55}
        bend={0.35}
        color="#555555"
        label={s === 1 ? 'tunnel' : undefined}
        labelAt={0.5}
        labelTone="accent"
        visible={s === 0 || s === 1}
      />

      {/* DNS resolution */}
      <Wire
        from={[-2.4, 0.5, 2.09]}
        to={[0.29, 0.5, 1.7]}
        active={s === 2}
        packets={1}
        speed={0.5}
        bend={0.4}
        color="#555555"
        label={s === 2 ? 'query' : undefined}
        labelAt={0.5}
        labelTone="ok"
        visible={s === 2}
      />
      <Wire
        from={[1.51, 0.5, 2.11]}
        to={[1.89, 0.5, 2.49]}
        active={s === 2}
        packets={1}
        speed={0.6}
        bend={0.3}
        color="#555555"
        label={s === 2 ? '10.96.0.20' : undefined}
        labelAt={0.5}
        labelTone="ok"
        visible={s === 2}
      />

      {/* Service DNAT path */}
      <Wire
        from={[-2.41, 0.5, 2.21]}
        to={[1.69, 0.5, 2.88]}
        active={s === 3}
        packets={1}
        speed={0.5}
        bend={0.45}
        color="#555555"
        label={s === 3 ? 'to ClusterIP' : undefined}
        labelAt={0.35}
        labelTone="accent"
        visible={s === 3}
      />
      <Wire
        from={[1.77, 0.5, 2.65]}
        to={[-0.6, 0.5, 1.34]}
        active={s === 3}
        packets={1}
        speed={0.55}
        bend={0.32}
        color="#555555"
        label={s === 3 ? 'DNAT → api' : undefined}
        labelAt={0.55}
        labelTone="accent"
        visible={s === 3}
      />

      {/* denied flow under isolation */}
      <Wire
        from={[0.34, 0.5, -0.39]}
        to={[-0.69, 0.5, 0.84]}
        active={false}
        packets={0}
        bend={0.35}
        color={COLORS.bad}
        label={s === 4 ? 'denied' : undefined}
        labelAt={0.5}
        labelTone="bad"
        visible={s === 4}
      />

      {/* allowed egress api → db */}
      <Wire
        from={[-0.66, 0.5, 0.88]}
        to={[2.31, 0.5, -1.88]}
        active={s === 4 || s === 5}
        packets={1}
        speed={0.48}
        bend={0.9}
        color="#555555"
        visible={s === 4 || s === 5}
      />

      {/* DNS allowed under egress policy */}
      <Wire
        from={[-0.56, 0.5, 1.24]}
        to={[0.3, 0.5, 1.44]}
        active={s === 5}
        packets={1}
        speed={0.6}
        bend={0.35}
        color="#555555"
        label={s === 5 ? 'DNS :53' : undefined}
        labelAt={0.5}
        labelTone="ok"
        visible={s === 5}
      />

      {/* egress to gateway */}
      <Wire
        from={[-0.55, 0.5, 1.09]}
        to={[2.78, 0.5, 0.61]}
        active={s === 5}
        packets={1}
        speed={0.5}
        bend={0.55}
        color="#555555"
        visible={s === 5}
      />
    </Stage>
  );
}

/* ───────────────────────── RBAC + admission + Pod Security ───────────────────────── */

export function RbacVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'Every API request passes three gates: authentication maps credentials to a user and groups, authorization decides whether the verb is allowed on the resource, then admission mutates or validates before etcd stores the object',
    'RBAC is purely additive: Roles and RoleBindings grant permissions inside one namespace, while ClusterRoles with ClusterRoleBindings grant cluster-scoped access — test effective access with kubectl auth can-i --as',
    'Pods run as a ServiceAccount; the kubelet requests a short-lived, audience-bound token through TokenRequest and projects it into the pod with rotation — disable automount for pods that never call the API server',
    'Admission controllers run after authorization: mutating controllers apply defaults and sidecars, validating controllers and CEL ValidatingAdmissionPolicies reject manifests that violate guardrails such as missing limits or privileged containers',
    'Pod Security Admission evaluates pods at admission through namespace labels: privileged, baseline or restricted, with enforce, audit and warn modes — start in warn to audit violations before enforcing restricted',
  ][s];

  const subjectSub = ['credentials', 'sa:checkout/web', 'sa:web', 'manifest request', 'pod spec'][s];

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'subject', tone: 'blue' },
        { label: 'allow decision', tone: 'ok' },
        { label: 'denied', tone: 'bad' },
        { label: 'API server', tone: 'accent' },
      ]}
      camera={CAMERA}
    >
      <FloorFrame center={[0, 0.25]} size={[9.0, 7.4]} />

      {/* namespace + cluster scope frames */}
      <FloorFrame
        center={[-0.7, 1.6]}
        size={[3.2, 3.0]}
        label="namespace checkout"
        active={s === 1 || s === 4}
        visible={s === 1 || s === 4}
      />
      <FloorFrame
        center={[2.1, -0.4]}
        size={[2.8, 2.8]}
        label="cluster scope"
        active={s === 1}
        visible={s === 1}
      />

      {/* subject */}
      <Machine
        pos={[-2.8, 0, 1.9]}
        size={[1.25, 0.74, 0.92]}
        label="subject"
        sub={subjectSub}
        tone={s === 2 ? 'blue' : s === 4 ? 'warn' : 'accent'}
        active={s === 0 || s === 1 || s === 2}
        status={s === 0 || s === 1 || s === 2 ? 'active' : s === 3 ? 'ok' : 'idle'}
        visible={s !== 4}
      />

      {/* API server */}
      <Machine
        pos={[1.6, 0, -2.6]}
        size={[1.45, 0.9, 1.05]}
        label="API server"
        sub={
          s === 0
            ? 'authn · authz'
            : s === 1
              ? 'authz: allow'
              : s === 2
                ? 'TokenRequest API'
                : s === 3
                  ? 'admission chain'
                  : 'PSA admission'
        }
        tone="accent"
        active={s >= 1}
        status={s === 0 || s === 2 ? 'active' : s === 1 || s === 4 ? 'ok' : 'idle'}
      />

      {/* etcd store */}
      <Store
        pos={[0.2, 0, -3.2]}
        radius={0.5}
        height={0.88}
        label="etcd"
        sub="object store"
        tone="accent"
        active={s === 0 || s === 3}
        status={s === 0 || s === 3 ? 'ok' : 'idle'}
        visible={s === 0 || s === 3}
      />

      {/* authn / authz / admission gates */}
      <Block pos={[-1.5, 0, 0.9]} size={[0.54, 0.68, 0.54]} active={s === 0} visible={s === 0}>
        <MiniLabel pos={[0, 1.0, 0]} text="authn" tone="accent" />
      </Block>
      <Block pos={[-0.3, 0, 0.3]} size={[0.54, 0.68, 0.54]} active={s === 0} visible={s === 0}>
        <MiniLabel pos={[0, 1.0, 0]} text="authz" tone="accent" />
      </Block>
      <Block pos={[0.6, 0, -0.3]} size={[0.54, 0.68, 0.54]} active={s === 0} visible={s === 0}>
        <MiniLabel pos={[0, 1.0, 0]} text="admission" tone="accent" />
      </Block>

      {/* RoleBinding */}
      <SlabStack
        pos={[-0.7, 0, 1.2]}
        slabSize={[1.9, 0.15, 0.74]}
        gap={0.07}
        visible={s === 1}
        items={[
          { label: 'RoleBinding', tone: 'accent', active: true },
          { label: 'sa:web → pod-reader', tone: 'ok' },
        ]}
      />

      {/* Role rules */}
      <SlabStack
        pos={[0.05, 0, 2.5]}
        slabSize={[1.9, 0.15, 0.74]}
        gap={0.07}
        visible={s === 1}
        items={[
          { label: 'Role pod-reader', tone: 'accent' },
          { label: 'pods: get list', tone: 'ok' },
        ]}
      />

      {/* ClusterRole + binding */}
      <SlabStack
        pos={[2.4, 0, 0.1]}
        slabSize={[1.9, 0.15, 0.74]}
        gap={0.07}
        visible={s === 1}
        items={[
          { label: 'ClusterRoleBinding', tone: 'blue' },
          { label: 'ClusterRole: nodes', tone: 'ok' },
          { label: 'verbs: get list', tone: 'ok' },
        ]}
      />

      {/* projected token */}
      <SlabStack
        pos={[0.1, 0, 2.9]}
        slabSize={[1.9, 0.15, 0.74]}
        gap={0.07}
        visible={s === 2}
        items={[
          { label: 'audience: kube-api', tone: 'blue' },
          { label: 'expiry: 1h', tone: 'ok' },
          { label: 'projected volume', tone: 'accent', active: true },
        ]}
      />

      {/* admission policy layers */}
      <SlabStack
        pos={[-0.6, 0, 1.0]}
        slabSize={[1.95, 0.15, 0.76]}
        gap={0.07}
        visible={s === 3}
        items={[
          { label: 'mutate: defaults', tone: 'blue', active: true },
          { label: 'validate: limits', tone: 'ok' },
          { label: 'CEL policy', tone: 'accent' },
        ]}
      />

      {/* Pod Security labels */}
      <SlabStack
        pos={[-0.7, 0, 1.5]}
        slabSize={[2.0, 0.15, 0.78]}
        gap={0.07}
        visible={s === 4}
        items={[
          { label: 'enforce: restricted', tone: 'ok', active: true },
          { label: 'warn: restricted', tone: 'blue' },
          { label: 'audit: baseline', tone: 'default' },
        ]}
      />

      {/* workload pods */}
      <PodNode
        pos={[1.7, 0, 2.3]}
        label="pod web"
        sub={s === 4 ? 'restricted' : 'sa:web'}
        status={s === 2 ? 'active' : 'ok'}
        active={s === 2 || s === 4}
        visible={s === 2 || s === 4}
      />
      <PodNode
        pos={[2.8, 0, 1.0]}
        label="privileged"
        sub="denied"
        status="bad"
        tone="bad"
        labelTone="bad"
        visible={s === 4}
      />

      {/* pipeline wires (step 0) */}
      <Wire
        from={[-2.1, 0.5, 1.75]}
        to={[-1.55, 0.5, 1.12]}
        active={s === 0}
        packets={1}
        speed={0.6}
        bend={0.18}
        color="#555555"
        visible={s === 0}
      />
      <Wire
        from={[-1.22, 0.5, 0.68]}
        to={[-0.48, 0.5, 0.4]}
        active={s === 0}
        packets={1}
        speed={0.65}
        bend={0.18}
        color="#555555"
        visible={s === 0}
      />
      <Wire
        from={[-0.03, 0.5, 0.22]}
        to={[0.42, 0.5, -0.1]}
        active={s === 0}
        packets={1}
        speed={0.65}
        bend={0.16}
        color="#555555"
        visible={s === 0}
      />
      <Wire
        from={[0.82, 0.5, -0.45]}
        to={[1.15, 0.55, -2.05]}
        active={s === 0}
        packets={1}
        speed={0.55}
        bend={0.3}
        color="#555555"
        visible={s === 0}
      />
      <Wire
        from={[1.15, 0.55, -2.85]}
        to={[0.66, 0.5, -3.05]}
        active={s === 0 || s === 3}
        packets={1}
        speed={0.6}
        bend={0.12}
        color="#555555"
        visible={s === 0 || s === 3}
      />

      {/* RBAC wires (step 1) */}
      <Wire
        from={[-2.1, 0.5, 1.7]}
        to={[-1.35, 0.45, 1.23]}
        active={s === 1}
        packets={1}
        speed={0.55}
        bend={0.22}
        color="#555555"
        visible={s === 1}
      />
      <Wire
        from={[0.0, 0.45, 1.55]}
        to={[-0.15, 0.45, 2.15]}
        active={s === 1}
        packets={1}
        speed={0.55}
        bend={0.22}
        color="#555555"
        visible={s === 1}
      />
      <Wire
        from={[0.6, 0.45, 2.4]}
        to={[1.2, 0.55, -2.05]}
        active={s === 1}
        packets={1}
        speed={0.45}
        bend={0.4}
        color="#555555"
        label={s === 1 ? 'allow' : undefined}
        labelAt={0.55}
        labelTone="ok"
        visible={s === 1}
      />
      <Wire
        from={[1.9, 0.45, -0.15]}
        to={[1.9, 0.5, -2.05]}
        active={s === 1}
        packets={1}
        speed={0.45}
        bend={0.25}
        color="#555555"
        visible={s === 1}
      />

      {/* TokenRequest wire (step 2) */}
      <Wire
        from={[1.72, 0.55, -2.0]}
        to={[1.62, 0.55, 1.85]}
        active={s === 2}
        packets={1}
        speed={0.5}
        bend={0.35}
        color="#555555"
        label={s === 2 ? 'TokenRequest' : undefined}
        labelAt={0.5}
        labelTone="ok"
        visible={s === 2}
      />

      {/* admission request wires (step 3) */}
      <Wire
        from={[-2.1, 0.5, 1.75]}
        to={[-1.2, 0.45, 1.2]}
        active={s === 3}
        packets={1}
        speed={0.55}
        bend={0.22}
        color="#555555"
        visible={s === 3}
      />
      <Wire
        from={[0.1, 0.45, 0.8]}
        to={[1.15, 0.55, -2.05]}
        active={s === 3}
        packets={1}
        speed={0.5}
        bend={0.3}
        color="#555555"
        visible={s === 3}
      />

      {/* PSA admitted + denied wires (step 4) */}
      <Wire
        from={[1.6, 0.5, 1.9]}
        to={[1.25, 0.55, -2.0]}
        active={s === 4}
        packets={1}
        speed={0.5}
        bend={0.3}
        color="#555555"
        label={s === 4 ? 'restricted ok' : undefined}
        labelAt={0.5}
        labelTone="ok"
        visible={s === 4}
      />
      <Wire
        from={[2.5, 0.5, 1.0]}
        to={[1.95, 0.5, -2.05]}
        active={false}
        packets={0}
        bend={0.45}
        color={COLORS.bad}
        visible={s === 4}
      />
    </Stage>
  );
}

/* ───────────────────────── High availability + upgrades ───────────────────────── */

export function HaVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 4);
  const caption = [
    'etcd writes need a quorum: three members tolerate one failure, five tolerate two, and even counts add cost without fault tolerance — use low-latency SSD storage and choose stacked or external etcd',
    'Run three API servers behind one load balancer endpoint with /readyz health checks; controller-manager and scheduler each elect a single leader via a Lease while standbys stay warm',
    'Upgrade one minor version at a time: etcd and the control plane first, then kubelets and kube-proxy node by node, keeping the API server newer than kubelet — back up etcd and upgrade add-ons afterward',
    'Cordon marks a node unschedulable and drain evicts pods through the Eviction API; a PodDisruptionBudget with minAvailable 1 allows one replica to move safely while DaemonSets need the ignore flag',
    'Spread replicas across nodes and zones with anti-affinity or topology spread, keep PDBs aligned with capacity, and back up workloads as well as etcd — rehearse failures and restores in game days',
  ][s];

  const showEtcd = s <= 1;
  const showLb = s >= 1;
  const showWorkers = s >= 2;
  const showPods = s >= 3;

  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={caption}
      legend={[
        { label: 'control plane', tone: 'accent' },
        { label: 'etcd quorum', tone: 'ok' },
        { label: 'worker node', tone: 'blue' },
        { label: 'drain / disruption', tone: 'warn' },
      ]}
      camera={CAMERA}
    >
      <FloorFrame center={[0, 0.15]} size={[9.0, 7.6]} />

      {/* control-plane nodes */}
      <Machine
        pos={[-2.6, 0, -0.4]}
        size={[1.45, 0.85, 1.05]}
        label="cp-1"
        sub={
          s === 0
            ? 'api + etcd'
            : s === 1
              ? 'api · standby'
              : s === 2
                ? 'v1.31 upgraded'
                : 'v1.31 api'
        }
        tone={s === 2 ? 'accent' : 'default'}
        active={s === 2}
        status="ok"
      />
      <Machine
        pos={[0.2, 0, -3.0]}
        size={[1.45, 0.85, 1.05]}
        label="cp-2"
        sub={
          s === 0
            ? 'api + etcd'
            : s === 1
              ? 'api · leader'
              : s === 2
                ? 'v1.31 upgraded'
                : 'v1.31 api'
        }
        tone={s === 1 ? 'ok' : s === 2 ? 'accent' : 'default'}
        labelTone={s === 1 ? 'ok' : undefined}
        active={s === 1 || s === 2}
        status="ok"
      />
      <Machine
        pos={[2.9, 0, 0.4]}
        size={[1.45, 0.85, 1.05]}
        label="cp-3"
        sub={
          s === 0
            ? 'api + etcd'
            : s === 1
              ? 'api · standby'
              : s === 2
                ? 'v1.31 upgraded'
                : 'v1.31 api'
        }
        tone={s === 2 ? 'accent' : 'default'}
        active={s === 2}
        status="ok"
      />

      {/* etcd members */}
      <Store
        pos={[-3.5, 0, 0.5]}
        radius={0.42}
        height={0.62}
        label="etcd-1"
        tone="ok"
        active={s === 0}
        status={s === 0 ? 'ok' : 'idle'}
        visible={showEtcd}
      />
      <Store
        pos={[-0.8, 0, -2.2]}
        radius={0.42}
        height={0.62}
        label="etcd-2"
        tone="ok"
        active={s === 0}
        status={s === 0 ? 'ok' : 'idle'}
        visible={showEtcd}
      />
      <Store
        pos={[1.6, 0, 0.8]}
        radius={0.42}
        height={0.62}
        label="etcd-3"
        tone="ok"
        active={s === 0}
        status={s === 0 ? 'ok' : 'idle'}
        visible={showEtcd}
      />

      {/* API load balancer */}
      <HexNode
        pos={[0, 0, 0.9]}
        radius={0.68}
        height={0.56}
        label="API LB"
        sub={s === 2 ? ':6443 v1.31' : ':6443 readyz'}
        tone="accent"
        labelTone="accent"
        active={showLb}
        visible={showLb}
      />

      {/* worker nodes */}
      <Machine
        pos={[-2.2, 0, 2.2]}
        size={[1.45, 0.82, 1.05]}
        label="worker-a"
        sub={
          s === 2
            ? 'v1.30 kubelet'
            : s === 3
              ? 'cordoned · drain'
              : 'zone-a'
        }
        tone={s === 3 ? 'warn' : 'blue'}
        labelTone={s === 3 ? 'warn' : undefined}
        active={s === 2 || s === 4}
        status={s === 3 ? 'warn' : s === 2 || s === 4 ? 'ok' : 'idle'}
        visible={showWorkers}
      />
      <Machine
        pos={[2.4, 0, 1.8]}
        size={[1.45, 0.82, 1.05]}
        label="worker-b"
        sub={
          s === 2
            ? 'v1.30 kubelet'
            : s === 3
              ? 'kubelet running'
              : 'zone-b'
        }
        tone="blue"
        active={s === 4}
        status={s >= 2 ? 'ok' : 'idle'}
        visible={showWorkers}
      />

      {/* upgrade order / PDB slabs */}
      <SlabStack
        pos={[0.7, 0, 3.4]}
        slabSize={[1.9, 0.15, 0.74]}
        gap={0.07}
        visible={s >= 2}
        items={
          s === 2
            ? [
                { label: '1 etcd + API', tone: 'accent', active: true },
                { label: '2 kubelets', tone: 'blue' },
                { label: '3 add-ons', tone: 'default' },
              ]
            : s === 3
              ? [
                  { label: 'minAvailable: 1', tone: 'ok', active: true },
                  { label: 'evict via API', tone: 'warn' },
                ]
              : [
                  { label: 'minAvailable: 1', tone: 'ok', active: true },
                  { label: 'spread 2 zones', tone: 'blue' },
                ]
        }
      />

      {/* workload pods */}
      <PodNode
        pos={[-0.2, 0, 2.3]}
        label="web-1"
        sub={s === 3 ? 'evicting' : 'zone-a'}
        status={s === 3 ? 'warn' : 'ok'}
        labelTone={s === 3 ? 'warn' : undefined}
        active={s === 4}
        visible={showPods}
      />
      <PodNode
        pos={[1.0, 0, 2.8]}
        label="web-2"
        sub={s === 3 ? 'running' : 'zone-b'}
        status={s === 4 ? 'active' : 'ok'}
        active={s === 3 || s === 4}
        visible={showPods}
      />

      {/* stacked vs external etcd note */}
      <MiniLabel
        pos={[-0.4, 0.9, 3.3]}
        text="stacked vs external etcd"
        tone="accent"
        visible={s === 0}
      />
      <MiniLabel
        pos={[-0.4, 1.5, -0.4]}
        text="quorum 2/3"
        tone="ok"
        visible={s === 0}
      />

      {/* etcd quorum ring */}
      <Wire
        from={[-3.2, 0.55, 0.25]}
        to={[-1.05, 0.55, -1.95]}
        active={s === 0}
        packets={1}
        speed={0.4}
        bend={0.45}
        color="#555555"
        visible={s === 0}
      />
      <Wire
        from={[-0.45, 0.55, -1.95]}
        to={[1.35, 0.55, 0.65]}
        active={s === 0}
        packets={1}
        speed={0.4}
        bend={0.45}
        color="#555555"
        visible={s === 0}
      />
      <Wire
        from={[1.18, 0.55, 0.8]}
        to={[-3.1, 0.55, 0.55]}
        active={s === 0}
        packets={1}
        speed={0.35}
        bend={0.55}
        color="#555555"
        visible={s === 0}
      />

      {/* LB → API servers */}
      <Wire
        from={[-0.63, 0.55, 0.59]}
        to={[-2.15, 0.55, 0.0]}
        active={s === 1}
        packets={1}
        speed={0.5}
        bend={0.3}
        color="#555555"
        visible={s >= 1}
      />
      <Wire
        from={[0.0, 0.55, 0.2]}
        to={[0.25, 0.55, -2.4]}
        active={s === 1}
        packets={1}
        speed={0.5}
        bend={0.35}
        color="#555555"
        visible={s >= 1}
      />
      <Wire
        from={[0.69, 0.55, 0.78]}
        to={[2.2, 0.55, 0.45]}
        active={s === 1}
        packets={1}
        speed={0.5}
        bend={0.28}
        color="#555555"
        visible={s >= 1}
      />

      {/* kubelets connect to LB */}
      <Wire
        from={[-0.55, 0.55, 1.3]}
        to={[-1.55, 0.55, 2.15]}
        active={s === 2 || s === 4}
        packets={1}
        speed={0.5}
        bend={0.35}
        color="#555555"
        visible={s >= 2}
      />
      <Wire
        from={[0.6, 0.55, 1.25]}
        to={[1.7, 0.55, 2.0]}
        active={s === 2 || s === 3 || s === 4}
        packets={1}
        speed={0.5}
        bend={0.35}
        color="#555555"
        visible={s >= 2}
      />

      {/* drain: reschedule web-1 to worker-b */}
      <Wire
        from={[-1.6, 0.55, 2.2]}
        to={[0.75, 0.55, 2.65]}
        active={s === 3}
        packets={1}
        speed={0.55}
        bend={0.55}
        color={COLORS.warn}
        visible={s === 3}
      />
    </Stage>
  );
}
