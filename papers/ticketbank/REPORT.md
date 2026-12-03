# TicketBank research report

[Interactive project and robot replays](https://danielortizvalencia.github.io/papers/ticketbank/) ? [Paper draft, November 13b (Notion access required)](https://app.notion.com/p/405578d580f681858e9dd38850471ef6#417578d580f68113b254d137f7caead5)

TicketBank keeps several tested noise inputs for a frozen robot policy. Before the arm moves, it uses the starting scene to choose one input. The robot then gets one attempt.

## What did choosing per start add?

In RoboMimic Can, the selector and the best single ticket used finalists from the same search. Across 3,600 new starts, placement success rose from 89.1% to 91.4%. Switching rescued 100 placements and lost 17. The paired gain was 2.3 percentage points (95% interval 1.7?2.9).

## How did the full procedure compare?

Protocol C2 gave each method 9,600 construction episodes. On a separate set of 3,600 test starts, TicketBank achieved 91.8% placement success and clipped random search achieved 45.9%. Both the search and the final choice rule differed. The interval for the 45.9-point gain (44.2?47.7) covers test starts for the three fitted banks.

## Evidence and scope

Both comparisons above concern one Can checkpoint. The interactive page shows individual wins and misses and reports where selection failed to help on other tasks. The November 13b manuscript contains the protocol details and statistical analysis.

[Experiment index (private research repository)](https://github.com/danielortval/TicketBank/blob/ticketbank/INDEX.md) ? [Replays and video selection notes (repository access required)](https://github.com/danielortval/TicketBank/blob/ticketbank/media/VIDEOS.md)
