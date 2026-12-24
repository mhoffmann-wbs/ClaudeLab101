import type en from './en';

export default {
	'site.title': 'ClaudeLab101',
	'site.tagline': 'Claude Code zum Anschauen und Ausprobieren',
	'site.intro':
		'Sieh, was Claude Code entscheidet und warum: welche Regel einen Befehl erlaubt, welche CLAUDE.md geladen wird, welcher Hook auslöst. Dann probierst du es selbst im Nachtzug-Repo aus. Jede Seite verlinkt die offizielle Claude-Code-Dokumentation.',
	'nav.home': 'Start',
	'nav.menu': 'Menü',
	'nav.chapters': 'Kapitel',
	'nav.language': 'Sprache',
	'nav.prev': 'Zurück',
	'nav.next': 'Weiter',
	'nav.showModules': 'Module in {chapter}',
	'nav.practice': 'Üben',
	'nav.lab': 'Config Lab',
	'nav.explorer': 'Session Explorer',
	'nav.missions': 'Missionen',
	'theme.toggle': 'Farbschema wechseln',
	'chapter.label': 'Kapitel {n}',
	'chapter.modules': 'Module',
	'chapter.comingSoon': 'Folgt bald',
	'chapter.count': '{n} Module',
	'chapter.countOne': '1 Modul',
	'module.tryThis': 'Probier es aus',
	'module.content': 'Interaktive Erklärung',
	'module.related': 'Verwandte Module',
	'module.docs': 'Claude-Code-Dokumentation',
	'docs.note': 'Die offizielle Dokumentation zur neuesten Version von Claude Code.',
	'notFound.title': 'Seite nicht gefunden',
	'notFound.back': 'Zurück zur Startseite',
	'home.lab':
		'Bau ein .claude-Setup für das Nachtzug-Repo, schick Tool-Aufrufe hinein und sieh, was entscheidet.',
	'home.explorer':
		'Geh eine ganze Sitzung Schritt für Schritt durch: Prompts, Tool-Aufrufe, Berechtigungsprüfungen, Hooks und das Kontextfenster.',
	'home.missions': 'Kleine Aufgaben im Nachtzug-Repo, geprüft von den Simulatoren.',
	'missions.title': 'Missionen',
	'missions.intro':
		'Aufgaben im Nachtzug-Repo. Jede Mission sagt, was das sleeper-Team braucht; du bearbeitest die Dateien des Setups. Die Simulatoren prüfen die Ziele, während du tippst, also zählt jedes Setup, das zum Ergebnis führt.',
	'missions.chapterLink': 'Erst lernen: Kapitel {n}, {chapter}',
	'missions.goalCount': '{n} Ziele',
	'missions.complete': 'Geschafft',
	'missions.forChapter': 'Missionen zu diesem Kapitel',
	'missions.goals': 'Ziele',
	'missions.goalDone': 'erreicht',
	'missions.goalOpen': 'offen',
	'missions.met': '{done} von {n} Zielen erreicht',
	'missions.howTo':
		'Bearbeite die Dateien unten. Jedes Ziel zeigt, was mit deinen Dateien gerade passiert, und wird grün, sobald es erfüllt ist.',
	'missions.now': 'Jetzt:',
	'missions.ruleFile': 'Steht in {file}.',
	'missions.inContext': 'im Kontext, aus {files}',
	'missions.notInContext': 'nicht im Kontext',
	'missions.session': '{model}, aus {from}; Effort {effort}, aus {effortFrom}.',
	'missions.modelFrom.flag': '--model',
	'missions.modelFrom.slash': '/model',
	'missions.modelFrom.env': 'ANTHROPIC_MODEL',
	'missions.modelFrom.defaultEnv': 'ANTHROPIC_DEFAULT_MODEL',
	'missions.modelFrom.account': 'dem Standard deines Kontos',
	'missions.effortFrom.flag': '--effort',
	'missions.effortFrom.env': 'CLAUDE_CODE_EFFORT_LEVEL',
	'missions.effortFrom.session': 'deiner Wahl in der Sitzung',
	'missions.effortFrom.model': 'dem Standard des Modells',
	'missions.effortFrom.setting': '{key} in {file}',
	'missions.userIgnored':
		'Das effortLevel in ~/.claude/settings.json zählt für dieses Modell nicht.',
	'missions.mode': '{mode}, aus {file}.',
	'missions.modeFlag': '{mode}, aus --permission-mode.',
	'missions.modeDefault': 'default: keine Datei setzt einen Modus.',
	'missions.settingValue': '{file} enthält {value}.',
	'missions.settingUnset': '{file} setzt es nicht.',
	'missions.skillMissing': 'die Skill-Datei fehlt.',
	'missions.skillRefused.notForClaude': 'Claude kann ihn nicht starten: Er ist nur für dich.',
	'missions.skillRefused.notUserInvocable': '/{name} startet ihn nicht: user-invocable ist false.',
	'missions.skillRefused.overrideOff': 'er ist in skillOverrides ausgeschaltet.',
	'missions.skillClaudeMay': 'Claude darf ihn für diese Nachricht starten.',
	'missions.skillRuns': 'er läuft, mit der Ausgabe von {commands}.',
	'missions.skillRunsPlain': 'er läuft.',
	'missions.skillAborted.permissionDenied': 'er bricht ab: Eine Deny-Regel lehnt {command} ab.',
	'missions.skillAborted.notAllowed':
		'er bricht ab: Keine Regel erlaubt {command}, und ein eingebetteter Befehl fragt nie nach.',
	'missions.skillAborted.commandFailed': 'er bricht ab: {command} ist fehlgeschlagen.',
	'missions.agentMissing': 'keine Datei in .claude/agents/ definiert {name}.',
	'missions.agent': '{name} bekommt {tools}; er läuft auf {model}.',
	'missions.mention.file': 'der Inhalt der Datei kommt mit deiner Nachricht.',
	'missions.mention.directory': 'die Liste des Ordners kommt mit deiner Nachricht.',
	'missions.mention.missing': 'dort ist nichts, also bleibt der Text, wie du ihn getippt hast.',
	'missions.mention.pathOnly.disabled':
		'nur der Pfad: CLAUDE_CODE_DISABLE_FILE_MENTIONS ist 1 in {file}.',
	'missions.mention.pathOnly.denied': 'nur der Pfad: Eine Read-Deny-Regel passt auf die Datei.',
	'missions.mention.pathOnly.binary':
		'nur der Pfad: Das Read-Tool kann diesen Dateityp nicht lesen.',
	'missions.mention.pathOnly.tooBig': 'nur der Pfad: Die Datei ist größer als 256 KB.',
	'missions.mention.pathOnly.overTokens':
		'nur der Pfad: Die Datei überschreitet das Token-Limit des Read-Tools.',
	'missions.serverMissing': '.mcp.json definiert keinen Server {name}.',
	'missions.server.notProject': '{name} verbindet sich.',
	'missions.server.enabledBy':
		'{name} verbindet sich: enabledMcpjsonServers in {file} gibt ihn frei.',
	'missions.server.allBy': '{name} verbindet sich: enableAllProjectMcpServers in {file}.',
	'missions.server.headless': '{name} verbindet sich: claude -p fragt nicht.',
	'missions.server.nobody':
		'{name} wartet: Keine Einstellungsdatei gibt ihn frei, also fragt die Sitzung dich beim Start.',
	'missions.server.rejectedBy': '{name} ist abgelehnt: disabledMcpjsonServers in {file}.',
	'missions.marketplaceMissing':
		'keine Einstellungsdatei, die diese Sitzung liest, trägt {name} ein.',
	'missions.marketplace.registers':
		'{name} registriert sich nach dem Start der Sitzung, eingetragen in {file}.',
	'missions.marketplace.known': '{name} ist auf diesem Rechner schon bekannt.',
	'missions.marketplace.ignored':
		'{name} wird ignoriert: {file} zählt erst, wenn du dem Ordner vertraust.',
	'missions.pluginOffDefault':
		'{id} ist aus: Keine Einstellungsdatei, die diese Sitzung liest, schaltet es ein.',
	'missions.plugin.loads': '{id} lädt, eingeschaltet in {file}.',
	'missions.plugin.off': '{id} ist aus: {file} setzt es auf false.',
	'missions.plugin.blocked': '{id} ist durch die verwalteten Einstellungen gesperrt.',
	'missions.plugin.notInstalled':
		'{id} ist in {file} eingeschaltet, aber auf diesem Rechner nicht installiert.',
	'missions.plugin.replaced': '{id} wird durch eine Kopie aus --plugin-dir ersetzt.',
	'missions.plugin.ignored':
		'{id} wird ignoriert: Die verwalteten Einstellungen sperren seinen Namen.',
	'missions.headlessNoCommand': 'das Skript enthält keinen claude-Befehl.',
	'missions.headlessError.notClaude': 'der Befehl beginnt nicht mit claude.',
	'missions.headlessError.unknownOption': 'der Lauf startet nicht: {arg} ist keine Option.',
	'missions.headlessError.missingValue': 'der Lauf startet nicht: {arg} braucht einen Wert.',
	'missions.headlessError.badValue': 'der Lauf startet nicht: {arg} nimmt {value} nicht an.',
	'missions.headlessError.noPrompt': 'der Lauf startet nicht: -p braucht einen Prompt.',
	'missions.headlessOutput.text': 'er gibt nur Claudes Antwort aus, als Text.',
	'missions.headlessOutput.json': 'er gibt ein JSON-Objekt aus.',
	'missions.headlessOutput.stream-json': 'er gibt ein JSON-Objekt pro Zeile aus.',
	'missions.headlessMode': 'Modus {mode}: {status}',
	'missions.headlessAuto': 'ein Klassifikator entscheidet jeden Aufruf.',
	'missions.headlessStatus.runs': 'er läuft.',
	'missions.headlessStatus.denied': 'eine Regel lehnt ihn ab.',
	'missions.headlessStatus.noPrompt': 'er würde fragen, und niemand kann antworten: abgelehnt.',
	'missions.headlessStatus.asks': 'er fragt dich.',
	'missions.headlessStatus.removed': 'Claude hat das Tool nicht: --disallowedTools entfernt es.',
	'missions.files': 'Deine Dateien',
	'missions.success': 'Mission geschafft!',
	'missions.next': 'Nächste Mission: {title}',
	'missions.allDone': 'Zurück zu allen Missionen',
	'missions.hints': 'Tipps',
	'missions.hint': 'Tipp zeigen ({shown}/{n})',
	'missions.anotherHint': 'Noch ein Tipp ({shown}/{n})',
	'missions.solution': 'Lösung zeigen',
	'missions.hideSolution': 'Lösung verbergen',
	'missions.useFile': 'In den Editor übernehmen',
	'missions.restart': 'Mission neu starten',
	'missions.restartDone': 'Die Mission beginnt von vorn: Die Dateien sind wieder wie am Anfang.',
	'terminal.heading': 'In deinem Terminal',
	'terminal.setup':
		'Funktioniert im Nachtzug-Starter-Repo. Öffne ein Terminal in seinem Ordner und starte Claude Code mit',
	'terminal.download': 'Starter-Repo herunterladen',
	'terminal.expect': 'Was du sehen solltest',
	'terminal.instead': 'Falls du etwas anderes siehst',
	'terminal.copy': 'Kopieren',
	'terminal.copied': 'Kopiert!',
	'perm.allow': 'läuft',
	'perm.ask': 'fragt dich',
	'perm.deny': 'abgelehnt',
	'perm.reason.denyRule': 'Die Deny-Regel {rule} passt. Deny-Regeln gewinnen in jedem Modus.',
	'perm.reason.askRule': 'Die Ask-Regel {rule} passt, also fragt Claude Code dich vorher.',
	'perm.reason.askRuleDontAsk':
		'Die Ask-Regel {rule} passt. Im Modus dontAsk ist niemand zum Fragen da, also wird der Aufruf abgelehnt.',
	'perm.reason.readDenyBlocksEdit':
		'Die Read-Deny-Regel {rule} passt. Eine Read-Deny-Regel blockiert auch das Schreiben derselben Datei.',
	'perm.reason.protectedPath':
		'{path} ist ein geschützter Pfad. Schreiben dort fragt in diesem Modus immer nach; Allow-Regeln ändern daran nichts.',
	'perm.reason.protectedPathDontAsk':
		'{path} ist ein geschützter Pfad. dontAsk lehnt Schreiben dort ab.',
	'perm.reason.protectedPathBypass':
		'{path} ist ein geschützter Pfad, aber bypassPermissions überspringt auch diese Nachfrage.',
	'perm.reason.allowRule': 'Die Allow-Regel {rule} passt, und keine Deny- oder Ask-Regel.',
	'perm.reason.readOnly':
		'Braucht keine Freigabe: ein reiner Lesebefehl oder eine gelesene Datei im Arbeitsverzeichnis.',
	'perm.reason.acceptEdits':
		'Der Modus acceptEdits gibt Dateiänderungen und Dateisystem-Befehle im Arbeitsverzeichnis frei.',
	'perm.reason.bypass': 'bypassPermissions gibt alles frei, was keine Deny- oder Ask-Regel stoppt.',
	'perm.reason.prompt': 'Keine Regel erlaubt es, also fragt Claude Code dich.',
	'perm.reason.dontAsk': 'Keine Regel erlaubt es. Im Modus dontAsk heißt das: abgelehnt.',
	'perm.reason.noApproval':
		'Einen Subagenten zu starten braucht keine Freigabe; seine eigenen Tool-Aufrufe werden geprüft, wenn sie laufen.',
	'perm.reason.planEdit':
		'Plan-Modus: Eine Änderung wartet auf dich (oder auf den freigegebenen Plan), egal was die Allow-Regeln sagen.',
	'perm.reason.criticalPath':
		'Dieses rm zielt auf einen kritischen Pfad. Keine Allow-Regel und kein Modus gibt es frei, also fragt Claude Code dich.',
	'perm.reason.criticalPathDontAsk':
		'Dieses rm zielt auf einen kritischen Pfad. dontAsk lehnt es ab.',
	'perm.reason.userInteraction':
		'AskUserQuestion braucht deine Antwort, also überspringt kein Modus und keine Allow-Regel die Frage.',
	'perm.reason.userInteractionDontAsk':
		'AskUserQuestion braucht deine Antwort. Im Modus dontAsk antwortet niemand, also wird es abgelehnt.',
	'perm.reason.mcpInteraction':
		'Der MCP-Server markiert dieses Tool als freigabepflichtig durch einen Menschen, also fragt es bei jedem Aufruf: Kein Modus und keine Allow-Regel überspringt das.',
	'perm.reason.mcpInteractionDontAsk':
		'Der MCP-Server markiert dieses Tool als freigabepflichtig durch einen Menschen. Im Modus dontAsk antwortet niemand, also wird es abgelehnt.',
	'perm.reason.outsideBlocked':
		'{path} liegt außerhalb der Arbeitsverzeichnisse, und eine Block-Einstellung lässt die Datei-Tools das ablehnen.',
	'perm.reason.redirectTarget':
		'der Befehl ist erlaubt, aber die Datei, die er schreibt (oder liest), braucht eine eigene Freigabe.',
	'perm.reason.redirectDenied':
		'Die Datei, die dieser Befehl schreibt oder liest, passt auf die Deny-Regel {rule}.',
	'perm.part': 'Teil {n}',
	'perm.partNeeds': 'braucht Freigabe',
	'perm.partByRule': 'erlaubt durch {rule}',
	'perm.partReadOnly': 'nur lesend',
	'perm.partAcceptEdits': 'acceptEdits',
	'perm.unparseable':
		'der Befehl endet mit && oder || ohne etwas dahinter. Er lässt sich nicht zerlegen, also greift keine Allow-Regel.',
	'settings.level.managed': 'Verwaltet',
	'settings.level.cli': 'Kommandozeile',
	'settings.level.local': 'Projekt lokal',
	'settings.level.project': 'Geteiltes Projekt',
	'settings.level.user': 'Benutzer',
	'settings.ignored.brokenFile': 'kein gültiges JSON, also gilt nichts aus dieser Datei',
	'settings.ignored.invalidRule': 'keine gültige Regel: übersprungen, der Rest der Datei gilt',
	'settings.ignored.notFromProject':
		'Projekt- und lokale Einstellungen können diesen Wert nicht setzen',
	'settings.ignored.waitsForTrust': 'wartet, bis du dem Ordner vertraust',
	'settings.ignored.managedRulesOnly':
		'die verwalteten Einstellungen lassen nur ihre eigenen Regeln zu',
	'lab.step.hookBlock': 'PreToolUse-Hooks, die blockieren',
	'lab.step.deny': 'Deny-Regeln',
	'lab.step.ask': 'Ask-Regeln',
	'lab.step.never': 'Was kein Modus freigibt',
	'lab.step.protected': 'Geschützte Pfade',
	'lab.step.hookAnswer': 'Ask oder Allow eines Hooks',
	'lab.step.modeFirst': 'Der Modus, vor den Allow-Regeln',
	'lab.step.allow': 'Allow-Regeln, nur lesend, acceptEdits',
	'lab.step.fallback': 'Nichts gibt ihn frei: der Modus entscheidet',
	'lab.reason.hookDeny': 'Ein PreToolUse-Hook blockiert den Aufruf, bevor eine Regel geprüft wird.',
	'lab.reason.hookAsk':
		'Ein PreToolUse-Hook antwortet ask, also fragt Claude Code dich (dontAsk lehnt stattdessen ab).',
	'lab.reason.hookAllow':
		'Ein PreToolUse-Hook antwortet allow, und keine Deny- oder Ask-Regel hält den Aufruf auf.',
	'lab.hookSkip.matcher': 'sein Matcher passt nicht auf {tool}',
	'lab.hookSkip.if': 'seine if-Regel passt nicht auf diesen Aufruf',
	'lab.hookSkip.ifOffToolEvent': 'if wirkt nur bei Tool-Events',
	'lab.hookSkip.disabled': 'disableAllHooks ist an',
	'lab.hookSkip.managedOnly': 'nur verwaltete Hooks laufen (allowManagedHooksOnly)',
	'lab.memorySkip.excluded': 'von claudeMdExcludes ausgeschlossen',
	'lab.memorySkip.agentsShadowed': 'eine CLAUDE.md zählt, also lädt AGENTS.md nicht',
	'lab.memorySkip.importTooDeep': 'mehr als vier Import-Stufen',
	'lab.memorySkip.importMissing': 'die importierte Datei gibt es nicht',
	'lab.memorySkip.externalImport': 'außerhalb des Arbeitsverzeichnisses und nicht bestätigt',
	'module.explorer': 'Schritt für Schritt im Session Explorer →',
	'module.explorerPreset':
		'Öffnet mit dem Preset „{preset}“: eine ganze Nachtzug-Sitzung, Schritt für Schritt, mit dem, was jeden Schritt entscheidet.',
	'module.explorerReference':
		'Öffnet mit dem Referenz-Setup: eine ganze Nachtzug-Sitzung, Schritt für Schritt, mit dem, was jeden Schritt entscheidet.',
	'module.lab': 'Probier es im Config Lab aus →',
	'module.labPreset':
		'Öffnet mit dem Preset „{preset}“: schick Nachtzug-Aufrufe dagegen und sieh, was sie entscheidet.',
	'module.labReference':
		'Öffnet mit dem Referenz-Setup: schick Nachtzug-Aufrufe dagegen und sieh, was sie entscheidet.'
} satisfies Record<keyof typeof en, string>;
