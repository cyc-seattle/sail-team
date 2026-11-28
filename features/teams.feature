Feature: Teams
  Teams lists the race teams, such as Doublehanded Race Team, with the pods in each, such as J-Pod and K-Pod. A pod is
  a race team inside another. Each team has its own page, which shows its Google Group, its pods, who holds a position
  on it today, such as its Head Coach and Parent Coordinators, and the offerings coming up for it and its pods. A team's
  roster lists each sailor with their division, school, and guardians, and how to reach the guardians who chose to
  share their email and phone. A division is one of the team's pods, or, for a team with none, one of its programs. A
  pod's roster is its team's, narrowed to the pod. A roster narrows to a division or a school, and a search finds
  anyone on any team by a sailor's or a guardian's name. Only households on a team and Crew see Teams. Each household
  decides on its Household page whether to share its guardians' email and phone. Every household, team, and program
  here is made up for the run.

  Rule: A household on a team sees the team's page, with its Google Group, coaches, and Parent Coordinators

    Scenario: A guardian sees who coaches their child's team, and how to email the team
      Given I'm a guardian whose child is on a team
      And the team has a Google Group
      And the team has a Head Coach and a Parent Coordinator
      And I've signed in
      When I open my child's team from Teams
      Then the team's page shows its Head Coach and its Parent Coordinator by name
      And the team's page links its Google Group's address

  Rule: A household on a team sees the team's roster, with the email and phone of the adults who share them

    Scenario: A guardian sees their child's teammates, and how to reach the guardians who share
      Given I'm a guardian whose child is on a team
      And a teammate whose guardian shares their email and phone
      And a teammate whose guardian doesn't share
      And I've signed in
      When I open my team's roster
      Then the roster shows my child and both teammates
      And the roster shows the sharing guardian's email and phone
      And the roster says the other guardian hasn't shared

  Rule: A roster narrows to a division or a school, and finds people on any team by name

    Scenario: A guardian narrows the roster to a pod, then to a school
      Given I'm a guardian whose child is in a pod of a team, at Lakeside Middle School
      And the pod has a Google Group
      And a second pod of the team, with a sailor at Eastlake High School
      And I've signed in
      When I open my team's roster
      Then the roster is on my child's team
      And the roster shows my child and the sailor at Eastlake High School, with their schools
      And the roster links the pod's Google Group
      When I pick the second pod
      Then the roster shows only the sailor at Eastlake High School
      When I pick all divisions, and Lakeside Middle School
      Then the roster shows only my child
      And the page's address keeps the filters, so I can share it

    Scenario: A guardian finds a teammate by searching for the teammate's guardian
      Given I'm a guardian whose child is on a team
      And a teammate whose guardian shares their email and phone
      And a teammate whose guardian doesn't share
      And I've signed in
      When I open my team's roster
      And I search for the sharing guardian's name
      Then the roster shows only that guardian's child, with the guardian's email and phone

  Rule: A household on no team sees no teams

    Scenario: A guardian whose child is in a program on no team can't open Teams
      Given I'm a guardian whose child is in a program on no team
      And I've signed in
      Then I don't see Teams in the menu
      When I open Teams
      Then the page says I don't have access to teams

  Rule: Crew see every team, with everyone's email and phone

    Scenario: A Crew member sees how to reach a guardian who doesn't share
      Given I'm on the Crew
      And a team with a sailor whose guardian doesn't share
      And I've signed in
      When I open the team's roster
      And I search for that guardian's name
      Then the roster shows that guardian's email and phone
