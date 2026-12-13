# Deadhead — getting, holding and losing a car

![Car ownership](./deadhead-car-ownership.png)

This is a state diagram of a car's **hold**: rented, financed or owned. It shows how a car
enters your fleet and the three ways it can leave. I used a state diagram because each hold
is a long-lived state with its own cost rule and its own exit.

Sources in `deadhead.html`: `acquire()`, `canAfford()`, `fixedPerCar()`, `sellCar()`,
`returnCar()`, `reconcileParkedBilling()`, `CFG.financeReserve`, `CFG.financeDays`, `CFG.parkGraceDays`.

Colour: green = equity / owned, amber = debt, pink = most expensive per day, red = lost.
