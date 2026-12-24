// Name check: turns typed names into chips, then asks public services
// whether each name is free as a domain, an npm package and a GitHub login.
// Everything runs in the browser. Nothing is registered or stored remotely.

const CACHE_PREFIX = 'nameCheck:v1:'
const CACHE_LIFETIME_MS = 15 * 60 * 1000
const REQUEST_TIMEOUT_MS = 12000
const MAX_PARALLEL_REQUESTS = 6

const STATUS_FREE = 'free'
const STATUS_TAKEN = 'taken'
const STATUS_UNKNOWN = 'unknown'
const STATUS_PENDING = 'pending'

const statusWordByStatus = {
	[STATUS_FREE]: 'Free',
	[STATUS_TAKEN]: 'Taken',
	[STATUS_UNKNOWN]: "Couldn't check",
	[STATUS_PENDING]: 'Checking',
}

// RDAP endpoints come from IANA's bootstrap file (data.iana.org/rdap/dns.json).
// .sh and .io are not in it, so they fall back to DNS.
const targetList = [
	{ id: 'com', label: '.com', kind: 'domain', tld: 'com', rdapBase: 'https://rdap.verisign.com/com/v1/' },
	{ id: 'ink', label: '.ink', kind: 'domain', tld: 'ink', rdapBase: 'https://rdap.nic.ink/' },
	{ id: 'dev', label: '.dev', kind: 'domain', tld: 'dev', rdapBase: 'https://pubapi.registry.google/rdap/' },
	{ id: 'sh', label: '.sh', kind: 'domain', tld: 'sh', rdapBase: '' },
	{ id: 'io', label: '.io', kind: 'domain', tld: 'io', rdapBase: '' },
	{ id: 'npm', label: 'npm', kind: 'npm' },
	{ id: 'github', label: 'GitHub', kind: 'github' },
]

const nameInput = document.getElementById('nameInput')
const entryForm = document.getElementById('entryForm')
const checkButton = document.getElementById('checkButton')
const clearButton = document.getElementById('clearButton')
const resultsSection = document.getElementById('results')
const summaryHeading = document.getElementById('summary')
const nameListElement = document.getElementById('nameList')

const runState = {
	runId: 0,
	names: [],
	resultsByName: {},
	isRunning: false,
	githubBlockedUntil: 0,
}

// Same shape as await-to-js: resolves to [error, data].
const to = (promise) => promise.then((data) => [null, data]).catch((error) => [error, undefined])

const normalizeName = (rawName) => {
	const lowered = String(rawName).toLowerCase().trim()
	const allowedOnly = lowered.replace(/[^a-z0-9-]/g, '')
	return allowedOnly.replace(/^-+|-+$/g, '')
}

const cleanNameList = (rawNames) => {
	const seenNames = new Set()
	const cleanedNames = []

	rawNames.forEach((rawName) => {
		const cleanedName = normalizeName(rawName)
		const isUsable = cleanedName.length > 0 && !seenNames.has(cleanedName)
		if (!isUsable) return
		seenNames.add(cleanedName)
		cleanedNames.push(cleanedName)
	})

	return cleanedNames
}

const escapeText = (value) =>
	String(value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;')

const formatClockTime = (timestampMs) =>
	new Date(timestampMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

// ---------- cache ----------

const readCachedResult = (targetId, name) => {
	const [readError, rawValue] = (() => {
		try {
			return [null, sessionStorage.getItem(CACHE_PREFIX + targetId + ':' + name)]
		} catch (error) {
			return [error, null]
		}
	})()

	if (readError || !rawValue) return null
	const cachedResult = JSON.parse(rawValue)
	const isFresh = Date.now() - cachedResult.checkedAt < CACHE_LIFETIME_MS
	if (!isFresh) return null
	return cachedResult
}

const writeCachedResult = (targetId, name, result) => {
	const isWorthKeeping = result.status === STATUS_FREE || result.status === STATUS_TAKEN
	if (!isWorthKeeping) return

	try {
		sessionStorage.setItem(CACHE_PREFIX + targetId + ':' + name, JSON.stringify({ ...result, checkedAt: Date.now() }))
	} catch (error) {
		// Storage can be full or blocked. The check still worked.
	}
}

// ---------- checks ----------

const fetchWithTimeout = (url) => fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), cache: 'no-store' })

const makeResult = (status, source, note) => ({ status, source, note: note || '' })

// DNS over HTTPS. NXDOMAIN (status 3) means the name is not in the zone,
// which almost always means nobody has registered it.
const checkDomainByDns = async (domainName) => {
	const dnsUrls = [
		'https://dns.google/resolve?type=NS&name=' + encodeURIComponent(domainName),
		'https://cloudflare-dns.com/dns-query?type=NS&ct=application/dns-json&name=' + encodeURIComponent(domainName),
	]

	for (const dnsUrl of dnsUrls) {
		const [fetchError, response] = await to(fetchWithTimeout(dnsUrl))
		if (fetchError || !response.ok) continue

		const [parseError, dnsAnswer] = await to(response.json())
		if (parseError) continue

		if (dnsAnswer.Status === 3) return makeResult(STATUS_FREE, 'DNS', 'No DNS record')
		if (dnsAnswer.Status === 0) return makeResult(STATUS_TAKEN, 'DNS', 'Has DNS records')
	}

	return makeResult(STATUS_UNKNOWN, 'DNS', 'DNS lookup failed')
}

const checkDomain = async (target, name) => {
	const domainName = name + '.' + target.tld
	if (name.length > 63) return makeResult(STATUS_UNKNOWN, '', 'Too long for a domain')
	if (!target.rdapBase) return checkDomainByDns(domainName)

	const [fetchError, response] = await to(fetchWithTimeout(target.rdapBase + 'domain/' + domainName))

	// A blocked or failed RDAP call falls back to DNS rather than guessing.
	if (fetchError) {
		const dnsResult = await checkDomainByDns(domainName)
		return { ...dnsResult, note: dnsResult.note + ' (registry unreachable)' }
	}

	if (response.status === 404) return makeResult(STATUS_FREE, 'Registry', 'Not registered')
	if (response.ok) return makeResult(STATUS_TAKEN, 'Registry', 'Registered')
	return checkDomainByDns(domainName)
}

const checkNpm = async (name) => {
	if (name.length > 214) return makeResult(STATUS_UNKNOWN, '', 'Too long for npm')

	const [fetchError, response] = await to(fetchWithTimeout('https://registry.npmjs.org/' + encodeURIComponent(name)))
	if (fetchError) return makeResult(STATUS_UNKNOWN, 'npm', 'npm registry unreachable')
	if (response.status === 404) return makeResult(STATUS_FREE, 'npm', 'No package')
	if (response.ok) return makeResult(STATUS_TAKEN, 'npm', 'Package exists')
	return makeResult(STATUS_UNKNOWN, 'npm', 'npm answered ' + response.status)
}

const checkGithub = async (name) => {
	if (name.length > 39) return makeResult(STATUS_UNKNOWN, '', 'Too long for GitHub')

	const isBlocked = runState.githubBlockedUntil > Date.now()
	if (isBlocked) return makeResult(STATUS_UNKNOWN, 'GitHub', 'Lookup limit, resets ' + formatClockTime(runState.githubBlockedUntil))

	const [fetchError, response] = await to(fetchWithTimeout('https://api.github.com/users/' + encodeURIComponent(name)))
	if (fetchError) return makeResult(STATUS_UNKNOWN, 'GitHub', 'GitHub unreachable')
	if (response.status === 404) return makeResult(STATUS_FREE, 'GitHub', 'No user or org')
	if (response.ok) return makeResult(STATUS_TAKEN, 'GitHub', 'Account exists')

	const isRateLimited = response.status === 403 || response.status === 429
	if (!isRateLimited) return makeResult(STATUS_UNKNOWN, 'GitHub', 'GitHub answered ' + response.status)

	const resetSeconds = Number(response.headers.get('x-ratelimit-reset'))
	const fallbackResetMs = Date.now() + 60 * 60 * 1000
	runState.githubBlockedUntil = resetSeconds ? resetSeconds * 1000 : fallbackResetMs
	return makeResult(STATUS_UNKNOWN, 'GitHub', 'Lookup limit, resets ' + formatClockTime(runState.githubBlockedUntil))
}

const runCheck = async (target, name) => {
	const cachedResult = readCachedResult(target.id, name)
	if (cachedResult) return cachedResult

	const checkByKind = {
		domain: () => checkDomain(target, name),
		npm: () => checkNpm(name),
		github: () => checkGithub(name),
	}

	const [checkError, result] = await to(checkByKind[target.kind]())
	if (checkError) return makeResult(STATUS_UNKNOWN, '', 'Check failed')

	writeCachedResult(target.id, name, result)
	return result
}

// ---------- links ----------

const getTakenLink = (target, name) => {
	if (target.kind === 'domain') return 'https://' + name + '.' + target.tld
	if (target.kind === 'npm') return 'https://www.npmjs.com/package/' + name
	return 'https://github.com/' + name
}

// ---------- scoring and words ----------

const countByStatus = (name, status) => {
	const resultsByTarget = runState.resultsByName[name] || {}
	return targetList.filter((target) => (resultsByTarget[target.id] || {}).status === status).length
}

const describeName = (name) => {
	const resultsByTarget = runState.resultsByName[name] || {}
	const pendingCount = countByStatus(name, STATUS_PENDING)
	if (pendingCount > 0) return 'Checking…'

	const freeCount = countByStatus(name, STATUS_FREE)
	const takenLabels = targetList.filter((target) => resultsByTarget[target.id].status === STATUS_TAKEN).map((target) => target.label)
	const unknownLabels = targetList.filter((target) => resultsByTarget[target.id].status === STATUS_UNKNOWN).map((target) => target.label)

	if (freeCount === targetList.length) return 'Free everywhere.'

	const parts = []
	if (takenLabels.length > 0) parts.push('Taken on ' + takenLabels.join(', ') + '.')
	if (unknownLabels.length > 0) parts.push("Couldn't check " + unknownLabels.join(', ') + '.')
	return parts.join(' ')
}

const getNameRank = (name) => {
	const freeCount = countByStatus(name, STATUS_FREE)
	const resultsByTarget = runState.resultsByName[name] || {}
	const hasFreeMainDomain = ['com', 'ink'].some((targetId) => (resultsByTarget[targetId] || {}).status === STATUS_FREE)
	return freeCount * 10 + (hasFreeMainDomain ? 5 : 0)
}

const getOrderedNames = () => {
	if (runState.isRunning) return runState.names
	const indexedNames = runState.names.map((name, index) => ({ name, index }))
	indexedNames.sort((left, right) => getNameRank(right.name) - getNameRank(left.name) || left.index - right.index)
	return indexedNames.map((entry) => entry.name)
}

const describeRun = () => {
	const totalCount = runState.names.length
	const nameWord = totalCount === 1 ? 'name' : 'names'
	if (runState.isRunning) return 'Checking ' + totalCount + ' ' + nameWord + '…'

	const clearNames = runState.names.filter((name) => countByStatus(name, STATUS_FREE) === targetList.length)
	if (clearNames.length === totalCount && totalCount === 1) return 'This name is free everywhere.'
	if (clearNames.length === totalCount) return 'All ' + totalCount + ' names are free everywhere.'
	if (clearNames.length > 0) return clearNames.length + ' of ' + totalCount + ' ' + nameWord + ' are free everywhere.'

	const bestName = getOrderedNames()[0]
	const bestFreeCount = countByStatus(bestName, STATUS_FREE)
	if (bestFreeCount === 0) return 'None of these are free anywhere.'
	return 'No name is free everywhere. ' + bestName + ' comes closest, free on ' + bestFreeCount + ' of ' + targetList.length + '.'
}

// ---------- rendering ----------

const renderCheckCell = (target, name, result) => {
	const statusClass = 'is' + result.status.charAt(0).toUpperCase() + result.status.slice(1)
	const statusWord = statusWordByStatus[result.status]
	const noteMarkup = result.note ? '<span class="checkNote">' + escapeText(result.note) + '</span>' : ''
	const isTaken = result.status === STATUS_TAKEN
	const labelMarkup = isTaken
		? '<a class="checkLabel" href="' + escapeText(getTakenLink(target, name)) + '" target="_blank" rel="noopener noreferrer">' + escapeText(target.label) + '</a>'
		: '<span class="checkLabel">' + escapeText(target.label) + '</span>'

	return (
		'<li class="checkCell ' + statusClass + '" title="' + escapeText(result.note || statusWord) + '">' +
		'<span class="mark ' + statusClass + '" aria-hidden="true"></span>' +
		labelMarkup +
		'<span class="checkStatus">' + escapeText(statusWord) + '</span>' +
		noteMarkup +
		'</li>'
	)
}

const renderNameItem = (name) => {
	const resultsByTarget = runState.resultsByName[name]
	const isClear = countByStatus(name, STATUS_FREE) === targetList.length
	const cellsMarkup = targetList.map((target) => renderCheckCell(target, name, resultsByTarget[target.id])).join('')
	const itemClass = isClear ? 'nameItem isClear' : 'nameItem'

	return (
		'<li class="' + itemClass + '">' +
		'<div class="nameHead">' +
		'<span class="nameText">' + escapeText(name) + '</span>' +
		'<span class="nameVerdict">' + escapeText(describeName(name)) + '</span>' +
		'</div>' +
		'<ul class="checkGrid">' + cellsMarkup + '</ul>' +
		'</li>'
	)
}

const render = () => {
	const hasNames = runState.names.length > 0
	resultsSection.hidden = !hasNames
	if (!hasNames) return

	summaryHeading.textContent = describeRun()
	nameListElement.innerHTML = getOrderedNames().map(renderNameItem).join('')
}

// ---------- running ----------

const runQueue = async (jobList, runId) => {
	const jobQueue = jobList.slice()

	const worker = async () => {
		while (jobQueue.length > 0) {
			if (runState.runId !== runId) return
			const job = jobQueue.shift()
			const result = await runCheck(job.target, job.name)
			if (runState.runId !== runId) return
			runState.resultsByName[job.name][job.target.id] = result
			render()
		}
	}

	const workerList = Array.from({ length: MAX_PARALLEL_REQUESTS }, worker)
	await Promise.all(workerList)
}

const startRun = async (names) => {
	const runId = runState.runId + 1
	runState.runId = runId
	runState.names = names
	runState.resultsByName = {}
	runState.isRunning = true

	names.forEach((name) => {
		runState.resultsByName[name] = {}
		targetList.forEach((target) => {
			runState.resultsByName[name][target.id] = makeResult(STATUS_PENDING, '', '')
		})
	})

	updateAddress(names)
	checkButton.isLoading = true
	render()

	const jobList = []
	names.forEach((name) => targetList.forEach((target) => jobList.push({ name, target })))

	await runQueue(jobList, runId)
	if (runState.runId !== runId) return

	runState.isRunning = false
	checkButton.isLoading = false
	render()
}

// ---------- address bar ----------

const updateAddress = (names) => {
	const pageUrl = new URL(location.href)
	if (names.length > 0) pageUrl.searchParams.set('names', names.join(','))
	if (names.length === 0) pageUrl.searchParams.delete('names')
	history.replaceState(null, '', pageUrl)
}

const readNamesFromAddress = () => {
	const namesParam = new URL(location.href).searchParams.get('names') || ''
	return cleanNameList(namesParam.split(/[\s,]+/))
}

// ---------- wiring ----------

const getInputNames = () => cleanNameList(nameInput.value || [])

const handleNamesChange = () => {
	const rawNames = nameInput.value || []
	const cleanedNames = cleanNameList(rawNames)
	const isAlreadyClean = cleanedNames.length === rawNames.length && cleanedNames.every((name, index) => name === rawNames[index])
	if (!isAlreadyClean) nameInput.value = cleanedNames
}

const handleSubmit = (event) => {
	event.preventDefault()

	// Let the tag input turn any half-typed word into a chip first.
	requestAnimationFrame(() => {
		const names = getInputNames()
		if (names.length === 0) return
		startRun(names)
	})
}

const handleClear = () => {
	runState.runId = runState.runId + 1
	runState.names = []
	runState.resultsByName = {}
	runState.isRunning = false
	nameInput.value = []
	checkButton.isLoading = false
	updateAddress([])
	render()
}

const start = async () => {
	await customElements.whenDefined('z-tag-input')
	nameInput.delimiter = ' '

	nameInput.addEventListener('change', handleNamesChange)
	entryForm.addEventListener('submit', handleSubmit)
	checkButton.addEventListener('click', handleSubmit)
	clearButton.addEventListener('click', handleClear)

	const namesFromAddress = readNamesFromAddress()
	if (namesFromAddress.length === 0) return
	nameInput.value = namesFromAddress
	startRun(namesFromAddress)
}

start()
