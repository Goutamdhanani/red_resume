// One line per concept. Only equivalent names share a row.
// List the preferred display name first, then common spellings separated by |.
const vocabulary = [
  // Languages
  'JavaScript|JS|ECMAScript', 'TypeScript|TS', 'Java', 'Kotlin', 'Scala',
  'Python|Python3', 'Ruby', 'PHP', 'Perl', 'Lua', 'Rust', 'Golang|Go language',
  'C++|CPP', 'C#|C Sharp', '.NET|Dotnet', 'F#|F Sharp',
  'Swift', 'Objective-C', 'Dart', 'MATLAB', 'R programming',
  'HTML|HTML5', 'CSS|CSS3', 'Sass|SCSS', 'WebAssembly|WASM',
  // Web and mobile
  'React|React.js|ReactJS', 'React Native', 'Next.js|NextJS', 'Redux|Redux Toolkit',
  'Vue.js|Vue|VueJS', 'Nuxt.js|Nuxt|NuxtJS', 'Angular', 'Svelte', 'SvelteKit',
  'Tailwind CSS|TailwindCSS|Tailwind', 'Bootstrap', 'Material UI|MUI', 'Storybook',
  'Node.js|NodeJS', 'Express.js|ExpressJS|Express', 'NestJS|Nest.js', 'Deno',
  'Django', 'Flask', 'FastAPI|Fast API', 'Spring Boot', 'Laravel', 'Ruby on Rails|Rails',
  'ASP.NET|ASP.NET Core', 'GraphQL', 'gRPC', 'OpenAPI|Swagger', 'WebSockets|WebSocket',
  'REST|RESTful', 'API|APIs', 'Microservices|Microservice', 'Distributed systems',
  'Android', 'iOS', 'Flutter', 'SwiftUI', 'Expo', 'Electron',
  'Vite', 'Webpack', 'Babel', 'npm', 'pnpm', 'Yarn',
  // Data stores and analytics
  'SQL', 'NoSQL', 'PostgreSQL|Postgres', 'MySQL', 'SQLite', 'MariaDB', 'SQL Server|MSSQL',
  'Oracle Database|Oracle DB', 'MongoDB|Mongo DB', 'Redis', 'Cassandra', 'DynamoDB',
  'Elasticsearch|Elastic Search', 'OpenSearch', 'Neo4j', 'Firebase', 'Supabase',
  'Kafka|Apache Kafka', 'RabbitMQ', 'Job queues|Job queue', 'Async processing|Asynchronous processing',
  'Spark|Apache Spark', 'PySpark', 'Hadoop', 'Airflow|Apache Airflow', 'dbt', 'ETL', 'ELT',
  'Snowflake', 'BigQuery', 'Databricks', 'Redshift', 'Data modeling|Data modelling',
  'Power BI|PowerBI', 'Tableau', 'Looker', 'Excel|MS Excel|Microsoft Excel', 'Google Sheets',
  // Cloud, platform and operations
  'AWS|Amazon Web Services', 'Azure|Microsoft Azure', 'GCP|Google Cloud|Google Cloud Platform',
  'EC2', 'S3', 'IAM|Identity and Access Management', 'AWS Lambda', 'CloudFormation', 'CloudWatch',
  'AKS|Azure Kubernetes Service', 'EKS|Elastic Kubernetes Service', 'GKE|Google Kubernetes Engine',
  'Azure Monitor', 'Key Vault', 'Log Analytics', 'Virtual networks|VNets|VNet',
  'Docker', 'Docker Compose', 'Kubernetes|K8s', 'K3s', 'Helm', 'OpenShift', 'Podman',
  'HPA|Horizontal Pod Autoscaler', 'Ingress', 'ConfigMaps|ConfigMap', 'Kubernetes Secrets',
  'Terraform', 'Ansible', 'Pulumi', 'Infrastructure as Code|IaC', 'Packer', 'Vagrant',
  'Git', 'GitHub', 'GitLab', 'Bitbucket', 'Subversion|SVN',
  'CI/CD|CI CD|CICD|Continuous Integration and Continuous Delivery|Continuous Integration and Continuous Deployment',
  'GitHub Actions', 'GitLab CI', 'Azure DevOps', 'Jenkins', 'CircleCI', 'Argo CD|ArgoCD', 'GitOps',
  'Prometheus', 'Grafana', 'Datadog', 'Splunk', 'OpenTelemetry|OTel', 'Observability', 'Logging',
  'Linux', 'Unix', 'Bash', 'Shell scripting', 'PowerShell', 'Windows Server', 'Ubuntu',
  'Nginx', 'Traefik', 'Load balancing|Load balancers', 'DNS', 'TCP/IP', 'Networking',
  'DevSecOps', 'Trivy', 'OWASP', 'OAuth|OAuth2|OAuth 2.0', 'JWT|JSON Web Tokens', 'SSO|Single Sign-On',
  // Quality, delivery and design
  'Testing', 'Unit testing|Unit tests', 'Integration testing|Integration tests', 'TDD|Test-driven development',
  'Jest', 'Vitest', 'Playwright', 'Cypress', 'Selenium', 'JUnit', 'Pytest', 'Postman',
  'Agile', 'Scrum', 'Kanban', 'Jira', 'Confluence', 'Project management', 'Product management',
  'Figma', 'Sketch', 'Photoshop', 'Illustrator', 'InDesign', 'After Effects', 'Premiere Pro',
  'UX|User experience', 'UI|User interface', 'Accessibility|A11y', 'WCAG', 'Design systems', 'Prototyping',
  // Machine learning
  'Machine learning|ML', 'Deep learning', 'Artificial intelligence|AI', 'Generative AI|GenAI',
  'LLM|LLMs|Large language models|Large language model', 'NLP|Natural language processing',
  'Computer vision', 'PyTorch', 'TensorFlow', 'Keras', 'Scikit-learn|sklearn', 'Pandas', 'NumPy',
  // Business
  'Salesforce', 'HubSpot', 'CRM|Customer relationship management', 'SAP', 'ERP',
  'SEO|Search engine optimization', 'SEM|Search engine marketing', 'Google Analytics|GA4',
  'Google Ads', 'Content marketing', 'Email marketing', 'Copywriting', 'WordPress', 'Shopify',
  'Financial modeling|Financial modelling', 'Bookkeeping', 'QuickBooks', 'Budgeting', 'Forecasting',
  'Recruiting|Recruitment', 'Talent acquisition', 'Customer service', 'Customer success',
];

function normalize(value) {
  return value.normalize('NFKC').replace(/[_\s‐‑–—-]+/gu, ' ').trim().toLowerCase();
}

const aliases = new Map();
for (const row of vocabulary) {
  const [name, ...variants] = row.split('|');
  for (const word of [name, ...variants]) aliases.set(normalize(word), name);
}

// A single scan with longest alternatives first keeps React Native distinct
// from React, and prevents Java matching JavaScript or SQL matching NoSQL.
const patterns = [...aliases.keys()].sort((a, b) => b.length - a.length)
  .map(word => word.replace(/[.*+?^$()|[\]\\]/g, '\\$&'));
const matcher = new RegExp('(?<![\\p{L}\\p{N}])(?:' + patterns.join('|') + ')(?![\\p{L}\\p{N}])', 'gu');

function detect(value) {
  const found = new Set();
  for (const hit of normalize(value).matchAll(matcher)) found.add(aliases.get(hit[0]));
  // Treat capitalized Go as a skill only in technical contexts.
  if (/\bGo\b(?=\s*(?:[,;:/)]|$|programming|developer|engineer))/.test(value)) found.add('Golang');
  return [...found];
}

function skillName(value) {
  const key = normalize(value);
  if (value === 'Go') return 'Golang';
  return aliases.get(key) || value.trim().replace(/_/g, ' ');
}

module.exports = { detect, skillName, normalize };
