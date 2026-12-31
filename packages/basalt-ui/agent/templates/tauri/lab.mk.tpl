# The screen states of the app (lab/run.ts): 'make state S=<name>' opens one, 'make ui-states' runs them all.

state: ## one screen state, its failures and picture: make state S=<name>
	@test -n "$(S)" || { echo 'usage: make state S=<name>'; exit 2; }
	__RUN__ lab/run.ts state $(S)

ui-states: ## every screen state at two sizes, light and dark, into lab/out/index.html
	__RUN__ lab/run.ts all

.PHONY: state ui-states
