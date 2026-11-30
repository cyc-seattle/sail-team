Feature: Clubspot
  Clubspot shows the camps that sync from Clubspot, read only, with whether each takes registrations, and links to
  its entries and registration form in Clubspot. A camp's page shows each class's sign-ups in each session.

  Scenario: Someone who reads Clubspot sees a camp, its status, and its links to Clubspot
    Given I'm a Catalog Reader who reads Clubspot
    And a camp in Clubspot that takes 10 sailors in a program the catalog offers to 10
    And I've signed in
    When I open Clubspot
    Then the camp is Open
    And its menu links to its entries in Clubspot
    When I open the camp
    Then it shows the class in its session, with none signed up of 10
