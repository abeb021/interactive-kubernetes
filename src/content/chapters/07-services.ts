import type { Chapter } from '../types';
import { checkpointSection, code, codeSection, diagramSection, labSection } from '../dsl';

const servicesChapter: Chapter = {
  id: 'k8s-07-services',
  order: 7,
  level: 'operator',
  concept: 'Services',
  title: 'Services and endpoints',
  subtitle: 'A stable address in front of Pods that keep changing.',
  commands: [
    { label: 'List services', command: 'kubectl get svc -o wide' },
    { label: 'Show endpoints', command: 'kubectl get endpointslices -A' },
    { label: 'Describe service', command: 'kubectl describe svc web' },
    { label: 'Port forward', command: 'kubectl port-forward svc/web 8080:80' },
    {
      label: 'Test from a pod',
      command: 'kubectl run netshoot --rm -it --image=nicolaka/netshoot -- curl -sv http://web:80',
    },
  ],
  checkpoint: {
    question:
      'Pods are Running and match a Service selector, but the Service has no ready endpoints. What is the most likely cause?',
    options: [
      'The readiness probe is failing, so the Pods are not counted as ready endpoints.',
      'kube-proxy is not running on the client node.',
      'The Service ClusterIP is outside the Pod CIDR.',
      'The Pods are missing the `kubernetes.io/service-name` label.',
    ],
    answer: 0,
    explanation:
      'EndpointSlices only include Pods that pass readiness. Running is not enough; the Pod must be Ready.',
  },
  sections: [
    diagramSection(
      'pods-come-and-go',
      'Pods come and go',
      'Pod IPs change every time a Pod is replaced. A **Service** gives a stable IP and DNS name in front of a moving set of Pods.',
      0,
    ),
    codeSection(
      'service-is-a-selector',
      'A Service is a selector',
      'This Service selects `app: web` and forwards port 80 to container port 8080. The name `web` becomes a DNS record.',
      code(
        'yaml',
        'service.yaml',
        `
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 8080
`,
        [
          {
            at: 'selects',
            focus: ['selector:', 'app: web'],
            cursor: 'app: web',
            annotation: 'The same label the Pods carry.',
          },
          {
            at: 'forwards',
            focus: ['port: 80', 'targetPort: 8080'],
            cursor: 'targetPort: 8080',
            annotation: 'Service port 80 maps to container port 8080.',
          },
          {
            at: 'DNS',
            focus: ['name: web'],
            annotation: 'Same namespace? Just call it web.',
          },
        ],
      ),
    ),
    diagramSection(
      'ready-pods-only',
      'Ready Pods only',
      'The EndpointSlice controller keeps a list of matching Pods that pass readiness. Not-ready Pods are removed from the list, not restarted.',
      1,
    ),
    diagramSection(
      'what-kube-proxy-does',
      'What kube-proxy does',
      'On every node, kube-proxy writes rules that map a Service IP to a ready Pod IP. eBPF dataplanes can do the same job without kube-proxy.',
      2,
    ),
    codeSection(
      'service-types',
      'Service types',
      '`ClusterIP` is internal. `NodePort` opens a port on every node. `LoadBalancer` asks the cloud for an external load balancer.',
      code(
        'yaml',
        'service type',
        `
spec:
  type: ClusterIP
  ports:
    - port: 80
      targetPort: 8080
`,
        [
          {
            at: 'NodePort',
            source: `
spec:
  type: NodePort
  ports:
    - port: 80
      targetPort: 8080
      nodePort: 30080
`,
            focus: ['type: NodePort', 'nodePort: 30080'],
            cursor: '30080',
            annotation: 'Reachable on every node at 30080.',
          },
          {
            at: 'LoadBalancer',
            source: `
spec:
  type: LoadBalancer
  ports:
    - port: 80
      targetPort: 8080
`,
            focus: ['type: LoadBalancer'],
            cursor: 'LoadBalancer',
            annotation: 'A cloud load balancer in front of NodePorts.',
          },
        ],
      ),
    ),
    codeSection(
      'headless-services',
      'Headless Services',
      'Set `clusterIP: None` and the Service stops load-balancing. DNS returns the Pod IPs directly — handy for databases and StatefulSets.',
      code(
        'yaml',
        'headless service',
        `
apiVersion: v1
kind: Service
metadata:
  name: db
spec:
  clusterIP: None
  selector:
    app: db
  ports:
    - port: 5432
`,
        [
          {
            at: 'None',
            focus: ['clusterIP: None'],
            cursor: 'None',
            annotation: 'No virtual IP is allocated.',
          },
          {
            at: 'Pod IPs',
            focus: ['selector:', 'app: db', 'port: 5432'],
            annotation: 'DNS returns each ready Pod address.',
          },
        ],
      ),
    ),
    diagramSection(
      'traffic-debugging',
      'Traffic debugging',
      'If a request fails: does the selector match? Are Pods ready? Does `targetPort` match the container? Is DNS resolving? Then check NetworkPolicies.',
      4,
    ),
    codeSection(
      'test-from-inside',
      'Test from inside',
      'Run a throwaway Pod next to the app and curl the Service name. That is the same path your app takes.',
      code(
        'bash',
        'test the path',
        `
kubectl run curl --rm -it --image=curlimages/curl -- sh
curl http://web.default.svc.cluster.local
kubectl get endpointslices -l kubernetes.io/service-name=web
`,
        [
          {
            at: 'throwaway',
            focus: ['kubectl run curl'],
            cursor: '--rm',
            annotation: 'A temporary client Pod.',
          },
          {
            at: 'Service name',
            focus: ['curl http://web'],
            cursor: 'web.default.svc.cluster.local',
            annotation: 'The full DNS name works from any namespace.',
          },
          {
            at: 'same path',
            focus: ['endpointslices'],
            annotation: 'Name resolves but nothing answers? Check endpoints.',
          },
        ],
      ),
    ),
    labSection(
      'lab',
      'Service & Ingress lab',
      'Your turn. Toggle Pods and readiness, change selectors, add an Ingress rule, and send a request through the path.',
      'service',
    ),
    checkpointSection(),
  ],
};

export default servicesChapter;
