Feature: Catalog sessions
  A session is what a family signs up for, such as Week 8 or Fall, with its dates. It's sold on a registration form,
  which is one Clubspot camp, and each program in it is an offering. A Catalog Writer sets them all up in the app.
  Anyone who reads the catalog sees them.

  Scenario: A Catalog Writer sets up a camp, from its form to its offerings
    Given I'm a Catalog Writer
    And a program to offer
    And I've signed in
    When I add a registration form for the camp
    And I add a session on it from Jun 21, 2027 to Jun 25, 2027
    And I offer the program in that session for $675, for 12 sailors
    Then Sessions lists the session under its form, with the program in it
    And the session's page shows the offering's price and capacity

  Scenario: A Catalog Reader sees the sessions but can't change them
    Given I'm a Catalog Reader
    And I've signed in
    When I open the catalog's Sessions
    Then I see the sessions
    And I can't add a session
