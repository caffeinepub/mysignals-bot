import Map "mo:core/Map";
import Iter "mo:core/Iter";
import Runtime "mo:core/Runtime";
import Order "mo:core/Order";
import Array "mo:core/Array";
import Time "mo:core/Time";

actor {
  // Custom Type Definitions
  type Direction = { #buy; #sell };
  type Status = { #active; #inactive };

  type Signal = {
    id : Nat;
    pair : Text;
    direction : Direction;
    entryPrice : Float;
    stopLoss : Float;
    takeProfit : Float;
    rrr : Float;
    timeframe : Text;
    status : Status;
    createdAt : Time.Time;
  };

  type Summary = {
    totalSignals : Nat;
    activeSignals : Nat;
    paperProfit : Float;
  };

  module Signal {
    public func compare(a : Signal, b : Signal) : Order.Order {
      Nat.compare(a.id, b.id);
    };
  };

  let signals = Map.empty<Nat, Signal>();
  var nextId = 1;

  // Seed Example Signals (BTC/USDT, ETH/USDT, SOL/USDT)
  system func preupgrade() { };
  system func postupgrade() {
    signals.clear();
    nextId := 1;
    addSeedSignal("BTC/USDT", #buy, 40000.0, 39000.0, 43000.0, "5m");
    addSeedSignal("ETH/USDT", #sell, 2500.0, 2600.0, 2200.0, "5m");
    addSeedSignal("SOL/USDT", #buy, 100.0, 95.0, 115.0, "5m");
  };

  func addSeedSignal(pair : Text, direction : Direction, entry : Float, sl : Float, tp : Float, timeframe : Text) {
    let signal : Signal = {
      id = nextId;
      pair;
      direction;
      entryPrice = entry;
      stopLoss = sl;
      takeProfit = tp;
      rrr = 3.0;
      timeframe;
      status = #active;
      createdAt = Time.now();
    };
    signals.add(nextId, signal);
    nextId += 1;
  };

  // Get All Signals (Sorted)
  public query func getAllSignals() : async [Signal] {
    signals.values().toArray().sort();
  };

  // Toggle Signal Active Status
  public shared ({ caller }) func toggleSignalStatus(id : Nat) : async () {
    switch (signals.get(id)) {
      case (null) { Runtime.trap("Signal not found") };
      case (?signal) {
        let newStatus = switch (signal.status) {
          case (#active) { #inactive };
          case (#inactive) { #active };
        };
        let updatedSignal : Signal = {
          id = signal.id;
          pair = signal.pair;
          direction = signal.direction;
          entryPrice = signal.entryPrice;
          stopLoss = signal.stopLoss;
          takeProfit = signal.takeProfit;
          rrr = signal.rrr;
          timeframe = signal.timeframe;
          status = newStatus;
          createdAt = signal.createdAt;
        };
        signals.add(id, updatedSignal);
      };
    };
  };

  // Get Today's Summary
  public query func getTodaySummary() : async Summary {
    let total = signals.size();
    let activeCount = signals.values().toArray().filter(func(s) { s.status == #active }).size();
    let paperProfit = signals.values().toArray().map(func(s) { s.rrr }).foldLeft(0.0, func(acc, p) { acc + p });

    {
      totalSignals = total;
      activeSignals = activeCount;
      paperProfit;
    };
  };
};
