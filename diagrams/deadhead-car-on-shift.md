# Deadhead — what a car does on your shift

![Car on shift](./deadhead-car-on-shift.png)

This is a state diagram of one car between clock on and clock off. "Dispatched" is the
deadhead leg, meaning empty kilometres to the pickup, which the game is named after.

Sources in `deadhead.html`: the `c.state` values (idle, dispatched, onTrip, toCharge, charging,
blocked, stranded, recovery), `strandCar()`, `recoverCar()`.

Simplified: charging and "to charger" are shown as one state. A stranded dispatched car
(no rider aboard) follows the same path without the rider penalty.
