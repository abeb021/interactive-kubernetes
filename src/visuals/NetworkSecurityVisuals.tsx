import {
  Box,
  Defs,
  G,
  KvSvg,
  SectionLabel,
  Txt,
  VizFrame,
  Wire,
  stageIndex,
  type VisualProps,
} from './kit';

/* ── 1. service ────────────────────────────────────────────────── */

const SV_STAGES = [
  'CLIENT → SERVICE VIP (CLUSTERIP)',
  'KUBE-PROXY DNAT → POD IP',
  'ENDPOINTSLICE: READY PODS SELECTED',
  'READINESS FAILS: ENDPOINT REMOVED',
  'NODEPORT / LOADBALANCER MODE',
];

const SV_NOTE: [string, string, string][] = [
  ['VIP IS VIRTUAL', 'no process listens on', '10.96.0.42 · iptables rules'],
  ['DNAT RULE', '10.96.0.42:80 →', '10.1.0.11:8080'],
  ['ENDPOINTS: 3 READY', 'matched by app=web', 'slices replace Endpoints'],
  ['POD-2 NOT READY', 'removed from slice', 'ready pods only get traffic'],
  ['NODEPORT · LOADBALANCER', 'LB 34.x.x.x:80 → node:30080', '→ kube-proxy → service → pods'],
];

export function ServiceVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, SV_STAGES.length);
  const p = 'sv';
  const pod2Ready = i < 3;
  const pods = [
    { name: 'web-1', ip: '10.1.0.11', x: 36, cx: 124, ready: true },
    { name: 'web-2', ip: '10.1.0.12', x: 230, cx: 318, ready: pod2Ready },
    { name: 'web-3', ip: '10.1.0.13', x: 424, cx: 512, ready: true },
  ];

  const wirePod1 = i === 1 || i === 2 || i === 3 || i === 4;
  const wirePod2 = pod2Ready && (i === 2 || i === 4);
  const wirePod3 = i === 2 || i === 3 || i === 4;

  return (
    <VizFrame
      title="Service virtual IP, kube-proxy DNAT, EndpointSlice readiness and NodePort mode"
      stage={SV_STAGES[i]}
      index={i}
      count={SV_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>SERVICE · VIP → KUBE-PROXY → ENDPOINTS → PODS</SectionLabel>

        <Box x={20} y={56} w={108} h={68} accent={accent} on={i === 0}>
          <Txt x={32} y={74} tone="ink" size={9.5} bold>CLIENT</Txt>
          <Txt x={32} y={90} tone="faint" size={8.5}>curl web:80</Txt>
          <Txt x={32} y={104} tone="faint" size={8.5}>resolve → VIP</Txt>
          <Txt x={32} y={118} tone="faint" size={8}>TCP · no TLS here</Txt>
        </Box>

        <Box x={20} y={164} w={108} h={72} accent={accent} on={i === 4}>
          <Txt x={32} y={182} tone="ink" size={9} bold>NODEPORT / LB</Txt>
          <Txt x={32} y={198} tone="faint" size={8.5}>nodeIP:30080</Txt>
          <Txt x={32} y={212} tone="faint" size={8.5}>LB 34.x.x.x:80</Txt>
          <Txt x={32} y={226} tone={i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            external entry
          </Txt>
        </Box>

        <Box x={168} y={48} w={188} h={88} accent={accent} on={i === 0 || i === 1 || i === 4}>
          <Txt x={180} y={66} tone="ink" size={10} bold>SERVICE web</Txt>
          <Txt x={180} y={86} tone={i <= 1 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            ClusterIP 10.96.0.42
          </Txt>
          <Txt x={180} y={102} tone="faint" size={8.5}>port 80 → targetPort 8080</Txt>
          <Txt x={180} y={118} tone="faint" size={8.5}>selector: app=web</Txt>
        </Box>

        <Box x={168} y={164} w={188} h={68} accent={accent} on={i === 1 || i === 4}>
          <Txt x={180} y={182} tone="ink" size={9.5} bold>KUBE-PROXY</Txt>
          <Txt x={180} y={198} tone="faint" size={8.5}>iptables / IPVS rules</Txt>
          <Txt x={180} y={214} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8.5}>
            {i === 1 ? 'DNAT per packet' : 'programmed on every node'}
          </Txt>
        </Box>

        <Box x={404} y={48} w={212} h={104} accent={accent} on={i === 2 || i === 3}>
          <Txt x={416} y={66} tone="ink" size={9.5} bold>ENDPOINTSLICE web</Txt>
          {pods.map((pod, idx) => {
            const rowY = 90 + idx * 20;
            const isRemoved = idx === 1 && !pod2Ready;
            return (
              <g key={pod.name}>
                <rect
                  x={416}
                  y={rowY - 7}
                  width={6}
                  height={6}
                  fill={isRemoved ? 'none' : idx === 1 && !pod2Ready ? 'none' : accent}
                  stroke={isRemoved ? accent : 'var(--hair-strong)'}
                  className="kv-box"
                />
                <Txt
                  x={428}
                  y={rowY}
                  size={8.5}
                  tone={isRemoved ? 'accent' : 'weak'}
                  accent={accent}
                >
                  {`${pod.ip}:8080`}
                </Txt>
                <Txt
                  x={604}
                  y={rowY}
                  size={7.5}
                  anchor="end"
                  tone={isRemoved ? 'accent' : 'faint'}
                  accent={accent}
                >
                  {isRemoved ? 'REMOVED' : 'READY'}
                </Txt>
              </g>
            );
          })}
          <Txt x={416} y={144} tone="faint" size={7.5}>
            only ready endpoints route
          </Txt>
        </Box>

        <Box x={404} y={164} w={212} h={72} accent={accent} on={i === 3 || i === 4}>
          <Txt x={416} y={180} tone={i >= 3 ? 'accent' : 'faint'} accent={accent} size={7.5} bold>
            {SV_NOTE[i][0]}
          </Txt>
          <Txt x={416} y={199} tone="ink" size={8.5}>{SV_NOTE[i][1]}</Txt>
          <Txt x={416} y={216} tone="weak" size={8.5}>{SV_NOTE[i][2]}</Txt>
          <Txt x={416} y={230} tone="faint" size={7.5}>session affinity optional</Txt>
        </Box>

        <Box x={20} y={256} w={596} h={120} accent={accent} strong>
          <Txt x={32} y={274} tone="faint" size={8.5}>NODE worker-1 · POD CIDR 10.1.0.0/24</Txt>
          {pods.map((pod) => {
            const failed = !pod.ready;
            return (
              <Box
                key={pod.name}
                x={pod.x}
                y={286}
                w={176}
                h={74}
                accent={accent}
                on={failed && i === 3}
                dashed={failed}
                dim={false}
              >
                <Txt x={pod.x + 12} y={304} tone="ink" size={9.5} bold>POD {pod.name}</Txt>
                <Txt x={pod.x + 12} y={320} tone="faint" size={8.5}>{pod.ip}:8080</Txt>
                <Txt x={pod.x + 12} y={334} tone="faint" size={8}>app=web · labels match</Txt>
                <Txt
                  x={pod.x + 12}
                  y={350}
                  tone={failed ? 'accent' : i >= 2 ? 'accent' : 'weak'}
                  accent={accent}
                  size={8}
                >
                  {failed ? 'NOT READY · REMOVED FROM SLICE' : 'READY · IN SLICE'}
                </Txt>
              </Box>
            );
          })}
        </Box>

        <Wire d="M 128 90 H 168" prefix={p} accent={accent} on={i === 0} />
        <Wire d="M 262 136 V 164" prefix={p} accent={accent} on={i === 1 || i === 4} />
        <Wire d="M 128 200 H 168" prefix={p} accent={accent} on={i === 4} />
        <Txt x={148} y={192} size={7} anchor="middle" tone={i === 4 ? 'accent' : 'faint'} accent={accent}>
          LB
        </Txt>

        {/* DNAT paths to pods */}
        <Wire d="M 262 232 V 244 H 124 V 286" prefix={p} accent={accent} on={wirePod1} />
        <Txt x={176} y={240} size={7} anchor="middle" tone={i === 1 ? 'accent' : 'faint'} accent={accent}>
          DNAT
        </Txt>
        {pod2Ready ? (
          <Wire d="M 262 232 V 250 H 318 V 286" prefix={p} accent={accent} on={wirePod2} />
        ) : (
          <Wire d="M 262 250 H 318 V 286" prefix={p} accent={accent} on={false} dashed dim />
        )}
        <Wire d="M 262 232 V 244 H 512 V 286" prefix={p} accent={accent} on={wirePod3} />
      </KvSvg>
    </VizFrame>
  );
}

/* ── 2. ingress ────────────────────────────────────────────────── */

const IG_STAGES = [
  'CLIENT → INGRESS CONTROLLER (L7)',
  'TLS TERMINATION AT INGRESS',
  'HOST/PATH RULES → SERVICE',
  'SERVICE → BACKEND PODS',
  'NO RULE MATCH → 404 DEFAULT BACKEND',
];

export function IngressVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, IG_STAGES.length);
  const p = 'ig';
  const row1On = i === 2 || i === 3;
  const row3On = i === 4;
  const path = i === 4 ? 'GET /missing' : 'GET /orders';

  return (
    <VizFrame
      title="Ingress controller layer 7 routing, TLS termination, host and path rules and default 404"
      stage={IG_STAGES[i]}
      index={i}
      count={IG_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>INGRESS · L7 ROUTER → SERVICES → PODS</SectionLabel>

        <Box x={20} y={56} w={112} h={78} accent={accent} on={i === 0 || i === 4}>
          <Txt x={32} y={74} tone="ink" size={9.5} bold>CLIENT</Txt>
          <Txt x={32} y={92} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8.5}>
            {path}
          </Txt>
          <Txt x={32} y={106} tone="faint" size={8.5}>host api.shop.test</Txt>
          <Txt x={32} y={120} tone="faint" size={8}>HTTPS :443</Txt>
        </Box>

        <Box x={20} y={160} w={112} h={72} accent={accent} on={i === 1}>
          <Txt x={32} y={178} tone="ink" size={9} bold>SECRET tls-cert</Txt>
          <Txt x={32} y={196} tone="faint" size={8.5}>TLS 1.3 cert</Txt>
          <Txt x={32} y={210} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8}>
            terminate here
          </Txt>
          <Txt x={32} y={224} tone="faint" size={7.5}>same ns as ingress</Txt>
        </Box>

        <Box
          x={176}
          y={40}
          w={200}
          h={212}
          accent={accent}
          on={i === 0 || row1On || row3On}
        >
          <Txt x={188} y={58} tone="ink" size={9.5} bold>INGRESS CONTROLLER</Txt>
          <Txt x={188} y={73} tone="faint" size={8}>L7 ROUTER · :443</Txt>

          {[
            { y: 90, text: 'api.shop.test/ → api-svc', on: row1On },
            { y: 116, text: '/static → static-svc', on: false },
            { y: 142, text: 'default → 404', on: row3On },
          ].map((row) => (
            <g key={row.text}>
              <rect
                x={186}
                y={row.y}
                width={180}
                height={22}
                rx={0}
                className="kv-box"
                fill={
                  row.on
                    ? `color-mix(in srgb, ${accent} 14%, transparent)`
                    : 'transparent'
                }
                stroke={row.on ? accent : 'var(--hair)'}
              />
              <Txt
                x={194}
                y={row.y + 15}
                size={8.5}
                tone={row.on ? 'accent' : row.text.startsWith('default') ? 'faint' : 'weak'}
                accent={accent}
              >
                {row.text}
              </Txt>
            </g>
          ))}

          <Box x={186} y={180} w={180} h={58} accent={accent} on={i === 1}>
            <Txt x={198} y={198} tone="ink" size={8.5} bold>TLS TERMINATE</Txt>
            <Txt x={198} y={214} tone="faint" size={8}>tls-cert secret</Txt>
            <Txt x={198} y={228} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8}>
              https in → http out
            </Txt>
          </Box>
        </Box>

        <Box x={412} y={46} w={192} h={66} accent={accent} on={i === 2 || i === 3}>
          <Txt x={424} y={64} tone="ink" size={9.5} bold>SERVICE api-svc</Txt>
          <Txt x={424} y={82} tone="faint" size={8.5}>ClusterIP :80 → pods :8080</Txt>
          <Txt x={424} y={98} tone="faint" size={8.5}>selector: app=api</Txt>
        </Box>

        <Box x={412} y={122} w={192} h={54} accent={accent}>
          <Txt x={424} y={140} tone="ink" size={9.5} bold>SERVICE static-svc</Txt>
          <Txt x={424} y={156} tone="faint" size={8.5}>ClusterIP :80 → static pods</Txt>
          <Txt x={424} y={168} tone="faint" size={8}>rule: /static</Txt>
        </Box>

        <Box x={412} y={196} w={88} h={58} accent={accent} on={row3On}>
          <Txt x={422} y={214} tone="ink" size={8.5} bold>DEFAULT</Txt>
          <Txt x={422} y={232} tone={row3On ? 'accent' : 'weak'} accent={accent} size={11} bold>404</Txt>
          <Txt x={422} y={246} tone="faint" size={7}>NO RULE MATCH</Txt>
        </Box>

        {/* pods */}
        <Box x={300} y={298} w={94} h={58} accent={accent} on={i === 3}>
          <Txt x={310} y={315} tone="ink" size={8.5} bold>POD api-1</Txt>
          <Txt x={310} y={330} tone="faint" size={7.5}>app=api</Txt>
          <Txt x={310} y={345} tone={i === 3 ? 'accent' : 'faint'} accent={accent} size={7.5}>READY</Txt>
        </Box>
        <Box x={404} y={298} w={94} h={58} accent={accent} on={i === 3}>
          <Txt x={414} y={315} tone="ink" size={8.5} bold>POD api-2</Txt>
          <Txt x={414} y={330} tone="faint" size={7.5}>app=api</Txt>
          <Txt x={414} y={345} tone={i === 3 ? 'accent' : 'faint'} accent={accent} size={7.5}>READY</Txt>
        </Box>
        <G dim={i !== 3}>
          <Box x={508} y={298} w={96} h={58} accent={accent}>
            <Txt x={518} y={315} tone="ink" size={8.5} bold>POD static-1</Txt>
            <Txt x={518} y={330} tone="faint" size={7.5}>app=static</Txt>
            <Txt x={518} y={345} tone="faint" size={7.5}>READY</Txt>
          </Box>
        </G>

        {/* wires */}
        <Wire d="M 132 90 H 176" prefix={p} accent={accent} on={i === 0 || i === 1 || i === 4} />
        <Txt x={154} y={82} size={7} anchor="middle" tone={i === 1 ? 'accent' : 'faint'} accent={accent}>
          TLS
        </Txt>
        <Wire d="M 132 196 H 186" prefix={p} accent={accent} on={i === 1} />

        <Wire d="M 366 101 H 388 V 79 H 412" prefix={p} accent={accent} on={row1On} />
        <Wire d="M 366 127 H 388 V 149 H 412" prefix={p} accent={accent} on={false} dim />
        <Wire d="M 366 153 H 392 V 225 H 412" prefix={p} accent={accent} on={row3On} />

        {/* service to pods */}
        <line
          x1={520}
          y1={112}
          x2={520}
          y2={276}
          stroke={i === 3 ? accent : 'var(--hair-strong)'}
          strokeWidth={i === 3 ? 1.6 : 1}
        />
        <line
          x1={347}
          y1={276}
          x2={520}
          y2={276}
          stroke={i === 3 ? accent : 'var(--hair-strong)'}
          strokeWidth={i === 3 ? 1.6 : 1}
        />
        <Wire d="M 347 276 V 298" prefix={p} accent={accent} on={i === 3} />
        <Wire d="M 451 276 V 298" prefix={p} accent={accent} on={i === 3} />
        <Wire d="M 556 176 V 298" prefix={p} accent={accent} on={false} dim />
      </KvSvg>
    </VizFrame>
  );
}

/* ── 3. network ────────────────────────────────────────────────── */

const NW_STAGES = [
  'POD NETWORK: ONE IP PER POD VIA CNI',
  'SAME-NODE: VETH → LINUX BRIDGE',
  'CROSS-NODE: ROUTES OR OVERLAY TUNNEL',
  'SERVICE DISCOVERY: COREDNS → VIP → KUBE-PROXY',
  'NETWORKPOLICY: ISOLATED PODS DENY BY DEFAULT',
];

export function NetworkVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, NW_STAGES.length);
  const p = 'nw';

  const pods = [
    { x: 36, name: 'web-a', app: 'app=web', ip: '10.244.1.5', cx: 95, cxLeft: 80 },
    { x: 170, name: 'api-a', app: 'app=api', ip: '10.244.1.6', cx: 229, cxLeft: 214 },
    { x: 346, name: 'db-b', app: 'app=db', ip: '10.244.2.9', cx: 405, cxLeft: 390 },
    { x: 482, name: 'worker-b', app: 'app=worker', ip: '10.244.2.10', cx: 541, cxLeft: 526 },
  ];

  return (
    <VizFrame
      title="Pod networking across nodes with CNI, CoreDNS, Service VIP and NetworkPolicy"
      stage={NW_STAGES[i]}
      index={i}
      count={NW_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>POD NETWORK · CNI · DNS · NETWORKPOLICY</SectionLabel>

        <Box x={20} y={44} w={290} h={214} accent={accent} strong>
          <Txt x={32} y={62} tone="ink" size={9}>NODE a · 10.0.1.10</Txt>
          <Txt x={298} y={251} tone="faint" size={7.5} anchor="end">CNI: bridge + veth</Txt>

          <Box
            x={36}
            y={80}
            w={118}
            h={76}
            accent={accent}
            on={i === 1 || i === 3}
            dim={i === 4 && false}
          >
            <Txt x={46} y={98} tone="ink" size={9.5} bold>POD web-a</Txt>
            <Txt x={46} y={114} tone="faint" size={8}>app=web</Txt>
            <Txt x={46} y={130} tone={i === 0 ? 'accent' : 'weak'} accent={accent} size={8.5}>10.244.1.5</Txt>
            <Txt x={46} y={146} tone="faint" size={7.5}>READY · :80</Txt>
          </Box>
          <Box x={170} y={80} w={118} h={76} accent={accent} on={i === 1 || i === 2}>
            <Txt x={180} y={98} tone="ink" size={9.5} bold>POD api-a</Txt>
            <Txt x={180} y={114} tone="faint" size={8}>app=api</Txt>
            <Txt x={180} y={130} tone={i === 0 ? 'accent' : 'weak'} accent={accent} size={8.5}>10.244.1.6</Txt>
            <Txt x={180} y={146} tone="faint" size={7.5}>READY · :8080</Txt>
          </Box>

          <Box x={148} y={176} w={148} h={64} accent={accent} on={i === 1}>
            <Txt x={160} y={194} tone="ink" size={8.5} bold>SAME NODE</Txt>
            <Txt x={160} y={210} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8}>
              veth → cni0 bridge
            </Txt>
            <Txt x={160} y={226} tone="faint" size={7.5}>L2 local · no encap</Txt>
          </Box>
        </Box>

        <Box x={330} y={44} w={290} h={214} accent={accent} strong>
          <Txt x={342} y={62} tone="ink" size={9}>NODE b · 10.0.1.11</Txt>
          <Txt x={608} y={251} tone="faint" size={7.5} anchor="end">CNI: route / vxlan</Txt>

          <Box x={346} y={80} w={118} h={76} accent={accent} on={i === 2} dashed={i === 4}>
            <Txt x={356} y={98} tone="ink" size={9.5} bold>POD db-b</Txt>
            <Txt x={356} y={114} tone="faint" size={8}>app=db</Txt>
            <Txt x={356} y={130} tone={i === 0 ? 'accent' : 'weak'} accent={accent} size={8.5}>10.244.2.9</Txt>
            <Txt x={356} y={146} tone="faint" size={7.5}>READY · :5432</Txt>
          </Box>
          <Box x={482} y={80} w={118} h={76} accent={accent}>
            <Txt x={492} y={98} tone="ink" size={9.5} bold>POD worker</Txt>
            <Txt x={492} y={114} tone="faint" size={8}>app=worker</Txt>
            <Txt x={492} y={130} tone={i === 0 ? 'accent' : 'weak'} accent={accent} size={8.5}>10.244.2.10</Txt>
            <Txt x={492} y={146} tone="faint" size={7.5}>READY</Txt>
          </Box>

          <Box x={346} y={176} w={258} h={64} accent={accent} on={i === 2}>
            <Txt x={358} y={194} tone="ink" size={8.5} bold>CROSS-NODE</Txt>
            <Txt x={358} y={210} tone={i === 2 ? 'accent' : 'faint'} accent={accent} size={8}>
              vxlan encap + UDP 8472
            </Txt>
            <Txt x={358} y={226} tone="faint" size={7.5}>or routed pod CIDRs · no NAT between pods</Txt>
          </Box>
        </Box>

        {/* same-node path */}
        <Wire d="M 95 156 V 166 H 229 V 156" prefix={p} accent={accent} on={i === 1} />
        {/* cross-node path */}
        {i !== 4 ? (
          <Wire d="M 288 118 H 346" prefix={p} accent={accent} on={i === 2} />
        ) : (
          <g>
            <line x1={288} y1={118} x2={313} y2={118} stroke={accent} strokeWidth={1.8} strokeDasharray="3 3" />
            <line x1={317} y1={102} x2={317} y2={134} stroke={accent} strokeWidth={2.2} />
            <Txt x={317} y={97} size={7.5} anchor="middle" tone="accent" accent={accent} bold>DENY</Txt>
          </g>
        )}
        <Txt
          x={317}
          y={108}
          size={7}
          anchor="middle"
          tone={i === 2 ? 'accent' : 'faint'}
          accent={accent}
          opacity={i === 4 ? 0 : 1}
        >
          VXLAN
        </Txt>

        {/* bottom boxes */}
        <Box x={20} y={282} w={168} h={86} accent={accent} on={i === 3}>
          <Txt x={32} y={300} tone="ink" size={9.5} bold>COREDNS</Txt>
          <Txt x={32} y={318} tone="faint" size={8}>web.default.svc</Txt>
          <Txt x={32} y={334} tone={i === 3 ? 'accent' : 'weak'} accent={accent} size={8.5}>→ 10.96.0.42</Txt>
          <Txt x={32} y={350} tone="faint" size={7.5}>cluster DNS :53</Txt>
        </Box>
        <Box x={200} y={282} w={180} h={86} accent={accent} on={i === 3}>
          <Txt x={212} y={300} tone="ink" size={9.5} bold>SERVICE web · VIP</Txt>
          <Txt x={212} y={318} tone="faint" size={8.5}>10.96.0.42:80</Txt>
          <Txt x={212} y={334} tone={i === 3 ? 'accent' : 'faint'} accent={accent} size={8}>
            kube-proxy DNAT →
          </Txt>
          <Txt x={212} y={350} tone="faint" size={8}>10.244.1.5:80</Txt>
        </Box>
        <Box x={392} y={282} w={228} h={86} accent={accent} on={i === 4}>
          <Txt x={404} y={300} tone="ink" size={9.5} bold>NETWORKPOLICY db-allow</Txt>
          <Txt x={404} y={318} tone="faint" size={8}>selected pod: db-b</Txt>
          <Txt x={404} y={334} tone={i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            allow ingress: app=web :5432
          </Txt>
          <Txt x={404} y={350} tone={i === 4 ? 'accent' : 'faint'} accent={accent} size={8}>
            default: DENY other pods
          </Txt>
        </Box>

        {/* DNS / service wires */}
        <Wire d="M 80 282 V 156" prefix={p} accent={accent} on={i === 3} dashed={i !== 3} />
        <Txt x={88} y={270} size={7} tone={i === 3 ? 'accent' : 'faint'} accent={accent}>
          DNS
        </Txt>
        <Wire d="M 188 318 H 200" prefix={p} accent={accent} on={i === 3} />
        <Wire d="M 290 282 V 258" prefix={p} accent={accent} on={i === 3} />
      </KvSvg>
    </VizFrame>
  );
}

/* ── 4. rbac ───────────────────────────────────────────────────── */

const RB_STAGES = [
  'SUBJECTS: USER · GROUP · SERVICEACCOUNT',
  'ROLEBINDING → ROLE (NAMESPACE SCOPE)',
  'CLUSTERROLEBINDING → CLUSTERROLE (CLUSTER SCOPE)',
  'API SERVER AUTHORIZES EACH REQUEST: ALLOW',
  'DENY: NO MATCHING RULE → 403 FORBIDDEN',
];

const RB_REQ = [
  'REQUEST: —   waiting for request',
  'BINDING: SA shop/deployer → Role pod-editor (ns shop)',
  'BINDING: Group ops → ClusterRole node-viewer (cluster)',
  'GET pods -n shop   as SA shop/deployer',
  'DELETE secrets -n shop   as SA shop/deployer',
];
const RB_RES = ['IDLE', 'BOUND', 'BOUND', 'ALLOW · 200', 'DENY · 403'];
const RB_SUB = [
  'AUTHENTICATION (WHO) → AUTHORIZATION (CAN?) → ADMISSION',
  'namespace-scoped RoleBinding grants only inside shop',
  'cluster-scoped ClusterRoleBinding grants in all namespaces',
  'rule: pods → get list watch (Role pod-editor)',
  'no rule matches verb=delete resource=secrets → forbidden',
];

export function RbacVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, RB_STAGES.length);
  const p = 'rb';
  const userOn = i === 0;
  const saOn = i === 0 || i === 1 || i === 3 || i === 4;
  const groupOn = i === 0 || i === 2;
  const rbOn = i === 1;
  const roleOn = i === 1 || i === 3;
  const crbOn = i === 2;
  const crOn = i === 2;
  const nsDim = i === 2;
  const clusterDim = i === 0 || i === 1 || i === 3 || i === 4;

  return (
    <VizFrame
      title="RBAC subjects, bindings, roles and API server authorization decisions"
      stage={RB_STAGES[i]}
      index={i}
      count={RB_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>RBAC · SUBJECT → BINDING → ROLE → DECISION</SectionLabel>

        {/* subjects */}
        <Box x={20} y={38} w={144} h={46} accent={accent} on={userOn}>
          <Txt x={32} y={56} tone="ink" size={9} bold>USER alice</Txt>
          <Txt x={32} y={72} tone="faint" size={8}>group: ops · via OIDC</Txt>
        </Box>
        <Box x={20} y={96} w={144} h={66} accent={accent} on={saOn}>
          <Txt x={32} y={114} tone="ink" size={9} bold>SERVICEACCOUNT</Txt>
          <Txt x={32} y={131} tone={saOn ? 'accent' : 'weak'} accent={accent} size={8.5}>shop/deployer</Txt>
          <Txt x={32} y={148} tone="faint" size={8}>pod-mounted JWT token</Txt>
        </Box>
        <Box x={20} y={232} w={144} h={56} accent={accent} on={groupOn}>
          <Txt x={32} y={250} tone="ink" size={9} bold>GROUP ops</Txt>
          <Txt x={32} y={267} tone="faint" size={8}>from OIDC or certs</Txt>
          <Txt x={32} y={279} tone="faint" size={7.5}>inherited by users</Txt>
        </Box>

        {/* namespace scope region */}
        <Box x={176} y={36} w={444} h={142} accent={accent} on={i === 1} strong dashed={false}>
          <Txt x={188} y={52} tone={i === 1 ? 'accent' : 'faint'} accent={accent} size={8} bold>
            NS SCOPE: SHOP
          </Txt>
        </Box>
        <g style={{ opacity: nsDim ? 0.4 : 1, transition: 'opacity .25s' }}>
          <Box x={186} y={58} w={166} h={104} accent={accent} on={rbOn}>
            <Txt x={198} y={74} tone="ink" size={9} bold>ROLEBINDING edit-pods</Txt>
            <Txt x={198} y={92} tone="faint" size={8.5}>ns: shop</Txt>
            <Txt x={198} y={107} tone="faint" size={8.5}>subjects:</Txt>
            <Txt x={198} y={121} tone={rbOn ? 'accent' : 'weak'} accent={accent} size={8.5}>SA shop/deployer</Txt>
            <Txt x={198} y={136} tone="faint" size={8.5}>roleRef: pod-editor</Txt>
            <Txt x={198} y={151} tone="faint" size={8}>scope: single namespace</Txt>
          </Box>
          <Box x={384} y={58} w={224} h={104} accent={accent} on={roleOn}>
            <Txt x={396} y={74} tone="ink" size={9} bold>ROLE pod-editor</Txt>
            <Txt x={396} y={90} tone="faint" size={8}>rules in namespace shop:</Txt>
            <Txt x={396} y={106} tone={i === 3 ? 'accent' : 'weak'} accent={accent} size={8.5}>
              pods → get list watch
            </Txt>
            <Txt x={396} y={120} tone={i === 3 ? 'accent' : 'weak'} accent={accent} size={8.5}>
              {'       '}create update delete
            </Txt>
            <Txt x={396} y={134} tone="weak" size={8.5}>deployments → get list update</Txt>
            <Txt x={396} y={148} tone="weak" size={8.5}>pods/log → get</Txt>
          </Box>
        </g>

        {/* cluster scope region */}
        <Box x={176} y={190} w={444} h={126} accent={accent} on={i === 2}>
          <Txt x={188} y={206} tone={i === 2 ? 'accent' : 'faint'} accent={accent} size={8} bold>
            CLUSTER SCOPE · ALL NAMESPACES
          </Txt>
        </Box>
        <g style={{ opacity: clusterDim ? 0.4 : 1, transition: 'opacity .25s' }}>
          <Box x={186} y={212} w={166} h={92} accent={accent} on={crbOn}>
            <Txt x={198} y={228} tone="ink" size={8.5} bold>CLUSTERROLEBINDING</Txt>
            <Txt x={198} y={242} tone="ink" size={9} bold>ops-view</Txt>
            <Txt x={198} y={258} tone={crbOn ? 'accent' : 'faint'} accent={accent} size={8.5}>subjects: Group ops</Txt>
            <Txt x={198} y={273} tone="faint" size={8.5}>roleRef: node-viewer</Txt>
            <Txt x={198} y={287} tone="faint" size={8}>scope: cluster-wide</Txt>
          </Box>
          <Box x={384} y={212} w={224} h={92} accent={accent} on={crOn}>
            <Txt x={396} y={228} tone="ink" size={9} bold>CLUSTERROLE node-viewer</Txt>
            <Txt x={396} y={246} tone={crOn ? 'accent' : 'weak'} accent={accent} size={8.5}>nodes → get list watch</Txt>
            <Txt x={396} y={261} tone="weak" size={8.5}>pods → get list (all ns)</Txt>
            <Txt x={396} y={276} tone="weak" size={8.5}>namespaces → get list</Txt>
            <Txt x={396} y={291} tone="faint" size={8}>no secrets · no writes</Txt>
          </Box>
        </g>

        {/* wires */}
        <Wire d="M 164 124 H 174 V 110 H 186" prefix={p} accent={accent} on={i === 1 || i === 3} />
        <Wire d="M 164 260 H 186" prefix={p} accent={accent} on={i === 2} />

        {/* decision strip */}
        <Box x={20} y={330} w={600} h={48} accent={accent} on={i >= 3}>
          <Txt
            x={32}
            y={350}
            size={9}
            tone={i >= 3 ? 'accent' : 'weak'}
            accent={accent}
            bold={i >= 3}
          >
            {RB_REQ[i]}
          </Txt>
          <Txt
            x={608}
            y={350}
            size={9}
            anchor="end"
            tone={i >= 3 ? 'accent' : 'faint'}
            accent={accent}
            bold
          >
            {RB_RES[i]}
          </Txt>
          <Txt x={32} y={366} size={8} tone="faint">
            {RB_SUB[i]}
          </Txt>
          <Txt x={608} y={366} size={7.5} anchor="end" tone="faint">
            AUTHN → AUTHZ → ADMISSION
          </Txt>
        </Box>
      </KvSvg>
    </VizFrame>
  );
}

/* ── 5. ha ─────────────────────────────────────────────────────── */

const HA_STAGES = [
  'TOPOLOGY: API LB → 3 CONTROL-PLANE NODES',
  'ETCD QUORUM: 2 OF 3 MEMBERS MUST AGREE',
  'ONE NODE FAILS: QUORUM 2/3 SURVIVES',
  'STACKED VS EXTERNAL ETCD · LEADER LEASE',
  'UPGRADE: DRAIN WORKER WITH PDB · CP ONE BY ONE',
];

const HA_INFO: [string, string][] = [
  ['LEADER ELECTION: 1 ACTIVE SCHEDULER', 'lease-based failover · 15s renew'],
  ['WRITES NEED 2/3 ETCD ACKS', 'majority commit before response'],
  ['QUORUM 2/3 OK · API CONTINUES', '1 node failure tolerated'],
  ['LEADER LEASE HELD BY CP-1', 'stacked co-located vs external etcd'],
  ['UPGRADE CP ONE AT A TIME', 'cordon + drain workers within PDB'],
];

export function HaVisual({ step, total, accent }: VisualProps) {
  const i = stageIndex(step, total, HA_STAGES.length);
  const p = 'ha';
  const cps = [
    { x: 20, name: 'CP-1', ip: '10.0.0.21' },
    { x: 228, name: 'CP-2', ip: '10.0.0.22' },
    { x: 436, name: 'CP-3', ip: '10.0.0.23' },
  ];
  const cp3Down = i === 2;
  const etctOn = i === 1 || i === 3;
  const workersVisible = i !== 3;
  const externalVisible = i === 3;
  const workers = [
    {
      x: 20,
      name: 'WORKER-1',
      ip: '10.0.0.31',
      pods: i === 4 ? ['EVICT', 'web-2', 'web-3'] : ['web-1', 'web-2', 'web-3'],
      note: i === 4 ? 'CORDONED · DRAIN 1 POD' : 'cpu 2/4 · mem 4/8',
    },
    { x: 228, name: 'WORKER-2', ip: '10.0.0.32', pods: ['web-4', 'web-5', 'web-6'], note: 'cpu 1/4 · mem 2/8' },
    { x: 436, name: 'WORKER-3', ip: '10.0.0.33', pods: ['web-7', 'web-8', 'web-9'], note: 'cpu 1/4 · mem 2/8' },
  ];

  return (
    <VizFrame
      title="High availability control plane topology, etcd quorum, leader election and safe upgrades"
      stage={HA_STAGES[i]}
      index={i}
      count={HA_STAGES.length}
      accent={accent}
    >
      <KvSvg>
        <Defs prefix={p} accent={accent} />
        <SectionLabel x={16} y={18}>HIGH AVAILABILITY · QUORUM · LEADER ELECTION · DRAIN</SectionLabel>

        <Box x={210} y={24} w={220} h={48} accent={accent} on={i === 0 || i === 2}>
          <Txt x={320} y={42} tone="ink" size={9.5} bold anchor="middle">API LOAD BALANCER</Txt>
          <Txt x={320} y={58} tone="faint" size={8} anchor="middle">VIP 10.0.0.10:6443 · health /readyz</Txt>
        </Box>

        {cps.map((cp, idx) => {
          const down = cp3Down && idx === 2;
          const cpOn = (i === 0 && !down) || (i === 2 && !down);
          return (
            <g key={cp.name}>
              <Box
                x={cp.x}
                y={90}
                w={184}
                h={124}
                accent={accent}
                on={cpOn}
                dashed={down}
              >
                <Txt x={cp.x + 12} y={108} tone={down ? 'faint' : 'ink'} size={9.5} bold>
                  {cp.name} · {cp.ip}
                </Txt>

                <Box
                  x={cp.x + 10}
                  y={116}
                  w={164}
                  h={34}
                  accent={accent}
                  on={etctOn && !down}
                  dashed={down}
                >
                  <Txt
                    x={cp.x + 20}
                    y={132}
                    tone={down ? 'faint' : 'ink'}
                    size={8.5}
                    bold
                  >
                    ETCD · member {idx + 1}
                  </Txt>
                  <Txt
                    x={cp.x + 20}
                    y={144}
                    tone={down ? 'accent' : idx === 0 ? 'accent' : 'faint'}
                    accent={accent}
                    size={8}
                  >
                    {down
                      ? 'DOWN · no quorum vote'
                      : idx === 0
                        ? i === 3
                          ? 'leader · stacked'
                          : 'leader'
                        : 'follower'}
                  </Txt>
                </Box>

                <Box
                  x={cp.x + 10}
                  y={156}
                  w={164}
                  h={34}
                  accent={accent}
                  dashed={down}
                >
                  <Txt x={cp.x + 20} y={172} tone={down ? 'faint' : 'ink'} size={8.5} bold>
                    {down ? 'API SERVER · UNREACHABLE' : 'API SERVER · :6443'}
                  </Txt>
                  <Txt x={cp.x + 20} y={183} tone="faint" size={7.5}>kube-apiserver</Txt>
                </Box>

                <Txt x={cp.x + 12} y={204} tone="faint" size={7.5}>
                  {i === 3 ? 'stacked: etcd on CP host' : down ? 'health check failing' : 'sched + controller-manager'}
                </Txt>
              </Box>
            </g>
          );
        })}

        {/* lb to cp wires */}
        <Wire d="M 280 72 V 80 H 112 V 90" prefix={p} accent={accent} on={i === 0 || (i === 2 && !cp3Down)} />
        <Wire d="M 320 72 V 90" prefix={p} accent={accent} on={i === 0 || i === 2} />
        <Wire d="M 360 72 V 80 H 528 V 90" prefix={p} accent={accent} on={i === 0} dim={cp3Down} />

        {/* etcd quorum links */}
        <Wire d="M 194 133 H 238" prefix={p} accent={accent} on={i === 1 || i === 2 || i === 3} both />
        <Wire d="M 402 133 H 446" prefix={p} accent={accent} on={i === 1 || i === 3} both dim={cp3Down} />
        <Txt x={216} y={125} size={7} anchor="middle" tone={i === 1 || i === 3 ? 'accent' : 'faint'} accent={accent}>
          raft
        </Txt>
        <Txt x={424} y={125} size={7} anchor="middle" tone={i === 1 || i === 3 ? 'accent' : 'faint'} accent={accent}>
          raft
        </Txt>

        {/* middle strip */}
        <Box x={20} y={226} w={292} h={34} accent={accent} on={i === 4}>
          <Txt x={32} y={240} tone={i === 4 ? 'accent' : 'weak'} accent={accent} size={8.5} bold>
            PDB web · minAvailable 2 / replicas 3
          </Txt>
          <Txt x={32} y={252} tone="faint" size={7.5}>disruptionsAllowed: 1 · evict one pod at a time</Txt>
        </Box>
        <Box x={324} y={226} w={296} h={34} accent={accent} on={i >= 1}>
          <Txt x={336} y={240} tone={i >= 1 ? 'accent' : 'weak'} accent={accent} size={8.5} bold>
            {HA_INFO[i][0]}
          </Txt>
          <Txt x={336} y={252} tone="faint" size={7.5}>{HA_INFO[i][1]}</Txt>
          {[0, 1, 2].map((idx) => {
            const dead = cp3Down && idx === 2;
            return (
              <rect
                key={idx}
                x={584 + idx * 11}
                y={234}
                width={7}
                height={7}
                fill={dead ? 'none' : i === 1 || i === 3 ? accent : 'var(--ink)'}
                stroke={dead ? accent : 'var(--hair-strong)'}
                strokeDasharray={dead ? '2 2' : undefined}
                className="kv-box"
              />
            );
          })}
        </Box>

        {/* workers */}
        <g style={{ opacity: workersVisible ? 1 : 0, transition: 'opacity .25s' }}>
          {workers.map((w, idx) => {
            const draining = i === 4 && idx === 0;
            return (
              <Box
                key={w.name}
                x={w.x}
                y={274}
                w={184}
                h={98}
                accent={accent}
                on={draining}
                dashed={draining}
              >
                <Txt x={w.x + 12} y={292} tone="ink" size={9} bold>
                  {w.name} · {w.ip}
                </Txt>
                {w.pods.map((pod, pi) => {
                  const evicting = pod === 'EVICT';
                  return (
                    <g key={pod}>
                      <rect
                        x={w.x + 10 + pi * 57}
                        y={304}
                        width={48}
                        height={28}
                        rx={0}
                        className="kv-box"
                        fill={
                          evicting
                            ? `color-mix(in srgb, ${accent} 14%, transparent)`
                            : 'var(--shade-soft)'
                        }
                        stroke={evicting ? accent : 'var(--hair)'}
                        strokeDasharray={evicting ? '3 3' : undefined}
                      />
                      <Txt
                        x={w.x + 34 + pi * 57}
                        y={321}
                        size={7.5}
                        anchor="middle"
                        tone={evicting ? 'accent' : 'weak'}
                        accent={accent}
                      >
                        {pod === 'EVICT' ? 'EVICT' : `p${pi + 1}`}
                      </Txt>
                    </g>
                  );
                })}
                <Txt
                  x={w.x + 12}
                  y={350}
                  tone={draining ? 'accent' : 'faint'}
                  accent={accent}
                  size={8}
                >
                  {w.note}
                </Txt>
                <Txt x={w.x + 12} y={363} tone="faint" size={7.5}>
                  {draining ? 'drain --ignore-daemonsets' : 'kubelet · pods'}
                </Txt>
              </Box>
            );
          })}
        </g>

        {/* external etcd overlay for stage 3 */}
        <g style={{ opacity: externalVisible ? 1 : 0, transition: 'opacity .25s' }}>
          <Txt x={20} y={288} tone="faint" size={8} bold>
            EXTERNAL ETCD · DEDICATED HOSTS · SAME 2/3 QUORUM
          </Txt>
          {[0, 1, 2].map((idx) => {
            const x = 20 + idx * 208;
            return (
              <g key={idx}>
                <Box x={x} y={300} w={184} h={58} accent={accent} on>
                  <Txt x={x + 12} y={320} tone="ink" size={9} bold>ETCD EXT-{idx + 1}</Txt>
                  <Txt x={x + 12} y={336} tone="faint" size={8}>dedicated host · separate disk</Txt>
                  <Txt x={x + 12} y={348} tone="accent" accent={accent} size={8}>
                    quorum member {idx + 1}/3
                  </Txt>
                </Box>
                {idx < 2 ? (
                  <Wire
                    d={`M ${x + 184} 329 H ${x + 208}`}
                    prefix={p}
                    accent={accent}
                    on
                    both
                  />
                ) : null}
              </g>
            );
          })}
          <Txt x={320} y={378} tone="faint" size={8} anchor="middle">
            stacked etcd shares CP host · external etcd scales control plane separately
          </Txt>
        </g>
      </KvSvg>
    </VizFrame>
  );
}
