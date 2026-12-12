Feature: Inventory
  Inventory lists every boat, motor, and piece of equipment CSC owns, and its boat classes. A Catalog Writer changes
  them in the app, in the asset list itself or in a dialog, and a change in the list is saved only with Save. A Catalog
  Reader reads them.

  Scenario: A Catalog Writer adds a sailboat, and its class counts it
    Given I'm a Catalog Writer
    And a boat class with no boats yet
    And I've signed in
    When I open Inventory
    And I add a sailboat of that class with sail number 77
    Then the asset list shows it under its class
    And Boat classes counts 1 boat of that class

  Scenario: A Catalog Reader reads the asset list but can't change it
    Given I'm a Catalog Reader
    And I've signed in
    When I open Inventory
    Then I see the asset list
    And I can't add an asset
    And I can't change the asset list

  Scenario: A Catalog Writer changes a boat in the asset list, and it's saved only with Save
    Given I'm a Catalog Writer
    And a sailboat of a new boat class, with sail number 77
    And I've signed in
    When I open Inventory
    And I change its serial number to "HULL-78" in the asset list
    Then the asset list says 1 unsaved change
    When I save the changes
    And I open Inventory again
    Then the asset list shows serial number "HULL-78"

  Scenario: A Catalog Writer gives a boat a model of its own
    Given I'm a Catalog Writer
    And a sailboat of a new boat class, with sail number 77
    And I've signed in
    When I open Inventory
    And I edit it
    Then its model shows its class
    When I set its model to "Club 420" and save
    And I open Inventory again
    And I edit it
    Then its model says "Club 420"

  Scenario: A value below zero can't be saved
    Given I'm a Catalog Writer
    And a sailboat of a new boat class, with sail number 77
    And I've signed in
    When I open Inventory
    And I change its value to -100 in the asset list
    Then its value says "Can't be negative"
    And I can't save the changes

  Scenario: Leaving with unsaved changes asks first
    Given I'm a Catalog Writer
    And a sailboat of a new boat class, with sail number 77
    And I've signed in
    When I open Inventory
    And I change its serial number to "HULL-78" in the asset list
    And I try to open Boat classes
    Then I'm asked whether to leave without saving
    And when I stay, the asset list still says 1 unsaved change
