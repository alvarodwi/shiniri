# Spec Delta

## ADDED Requirements

### Requirement: Content command

With Telegram and `config/content.json` present, `/content` from the allowed chat SHALL run the content check at once and reply with its result, whatever the hour and even when the game day is done or out of tries.

#### Scenario: Day already done

- **WHEN** `/content` is sent after the game day was marked done
- **THEN** the banners and notes are fetched again and the reply gives the result

#### Scenario: Outside the window

- **WHEN** `/content` is sent at 12:00 WIB
- **THEN** the check runs

#### Scenario: Check already running

- **WHEN** `/content` is sent while a content check is running
- **THEN** no second check starts and the reply says one is already running

#### Scenario: Command fails

- **WHEN** a check started by `/content` fails
- **THEN** the reply gives the error and the failure does not use up one of the day's tries

#### Scenario: Content is off

- **WHEN** `/content` is sent without `config/content.json`
- **THEN** the reply says the content check is off

### Requirement: Pending patch note message

With Telegram configured, a content check SHALL send one message for each patch note that is not on the site and has no new NIKKE banner to carry it.

#### Scenario: Note before patch day

- **WHEN** a patch note is stored and there is no new NIKKE banner
- **THEN** one message gives its title and says it is pending, and nothing is pushed

#### Scenario: Already told

- **WHEN** a later check finds the same note still pending
- **THEN** no message is sent

#### Scenario: Several at once

- **WHEN** two untold patch notes are pending
- **THEN** one message lists both

#### Scenario: Pending message fails

- **WHEN** the message can't be sent
- **THEN** it is not recorded and the next check tries again

#### Scenario: Developer's note

- **WHEN** only a developer's note is pending
- **THEN** no message is sent

### Requirement: Edelweiss image reminder

With Edelweiss configured, the Telegram message for a pushed content pull request SHALL remind the owner to sync Edelweiss's images after merging.

#### Scenario: Edelweiss configured

- **WHEN** a content pull request is pushed and Edelweiss is configured
- **THEN** the message with the link also says `After merging, sync Edelweiss images.`

#### Scenario: Edelweiss off

- **WHEN** a content pull request is pushed and Edelweiss is not configured
- **THEN** the message has no reminder

## MODIFIED Requirements

### Requirement: Content pull request

With `config/content.json` present, `watch` SHALL open at most one content pull request per game day, only for a new NIKKE banner.

#### Scenario: Row missing

- **WHEN** a new banner's NIKKE has no `NikkeDatabase` row
- **THEN** nothing is pushed and the day is not done

#### Scenario: News only

- **WHEN** there are new notes but no new NIKKE banner
- **THEN** nothing is pushed and the day is not done

#### Scenario: Banner arrives late

- **WHEN** a check in the window found nothing new and the banner appears an hour later
- **THEN** the next check, or a restart in the window, opens the pull request

#### Scenario: Boss art fails

- **WHEN** only the boss art step fails
- **THEN** the pull request still goes out
