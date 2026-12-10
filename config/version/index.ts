import data from './data.json' with { type: 'json' }
export default data.versions[data.versions.length - 1]?.path || "0.0.0"
