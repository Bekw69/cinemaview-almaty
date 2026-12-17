# Boundaries and next steps

The current demo covers one synthetic hall, five movies, live inventory, guest holds, 3D preview, seat changes, simulated checkout and asynchronous tickets. See the [measurements](load.md) for observed capacity.

Before exposing a public service, address these issues in order.

1. Add authenticated accounts, token revocation, admission control and abuse protection across sessions. Restrict operational endpoints and isolate database roles.
2. Measure a real cinema, verify screen and eye positions, check sight lines with the venue and license the programme artwork.
3. Add a real payment provider with signed callbacks, reconciliation, cancellations and refunds.
4. Use independent hosts, tested backups, fenced PostgreSQL failover, multiple Kafka brokers and a controller quorum. Rehearse recovery under sustained traffic.
5. Evaluate an enforceable schema registry and binary event encoding if additional consumers need them. Define retention for commands, confirmations and quarantined records before deleting historical data.
