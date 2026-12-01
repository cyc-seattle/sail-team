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
    Then the asset list shows it under Sailboats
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
    And I change its sail number to 78 in the asset list
    Then the asset list says 1 unsaved change
    When I save the changes
    And I open Inventory again
    Then the asset list shows sail number 78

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
    And I change its make to "Zim" in the asset list
    And I try to open Boat classes
    Then I'm asked whether to leave without saving
    And when I stay, the asset list still says 1 unsaved change
