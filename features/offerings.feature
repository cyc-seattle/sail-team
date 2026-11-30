Feature: Offerings
  Offerings lists what CSC sells, one offering to a row, for a year, grouped by camp, program or session. Nothing
  there is edited: an offering changes in the plan, then Sync from plan. Each offering warns where it differs from
  the plan in force or from Clubspot, so someone can put it right.

  Scenario: Someone who reads the catalog and Clubspot sees an offering under its camp, and where it differs from Clubspot
    Given I'm a Catalog Reader who reads Clubspot
    And a camp in Clubspot that takes 10 sailors in a program the catalog offers to 12
    And I've signed in
    When I open Offerings for 2027
    Then the offering is under its camp
    And its warning says the catalog takes 12 and Clubspot 10

  Scenario: Offerings grouped by program
    Given I'm a Catalog Reader who reads Clubspot
    And a camp in Clubspot that takes 12 sailors in a program the catalog offers to 12
    And I've signed in
    When I open Offerings for 2027
    And I group them by program
    Then the offering is under its program, with its camp beside it
    And it has no warning about Clubspot
