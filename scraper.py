"""Collects Steam groups into groups.csv.

python scraper.py                  carry on after the last ID in groups.csv
python scraper.py 1140135 1140556  recheck the "N/A" groups from the first ID to the last
"""
import csv
import os
import re
import sys
import time

import requests
from bs4 import BeautifulSoup

FILE = "groups.csv"
STOP = 10000001

# seconds to wait between groups
DELAY = 1
# seconds to wait before each new try when Steam blocks a request or it fails
RETRY_WAITS = [30, 60, 120, 300, 600]

# what Steam's error page says when a group doesn't exist or was taken down
NO_GROUP = [
    "There was an error retrieving information about the specified group",
    "This group has been removed for violating the Steam Community Rules",
]

NOT_FOUND = ["N/A", "N/A", "N/A"]

session = requests.Session()
# the error message is only recognised in English
session.headers["Accept-Language"] = "en"


class TryAgain(Exception):
    """The page doesn't tell us whether the group exists."""


class Blocked(Exception):
    """Still no answer after every retry."""


def read_page(status, html):
    """Returns [name, tag, date], or NOT_FOUND if Steam says there is no group."""
    if status != 200:
        raise TryAgain("Steam answered with status " + str(status))

    soup = BeautifulSoup(html, 'html.parser')

    # Steam uses the same error box for "no group" and for "too many requests",
    # so the message has to be checked too
    error = soup.find('div', attrs={"class": "error_ctn"})
    if error:
        message = " ".join(error.text.split())
        if any(text in message for text in NO_GROUP):
            return NOT_FOUND
        raise TryAgain("Steam's error page says: " + message[:200])

    # some IDs belong to a game instead of a group
    store_page = soup.find('img', attrs={"class": "apphub_StoreAppLogo"})
    community_hub = soup.find('div', attrs={"class": "apphub_HomeHeader"})
    if store_page or community_hub:
        return NOT_FOUND

    name = soup.find('div', attrs={"class": "grouppage_resp_title ellipsis"})
    tag = soup.find('span', attrs={"class": "grouppage_header_abbrev"})
    date = soup.find('div', attrs={'class': 'data'})
    if not (name and tag and date):
        title = soup.find('title')
        raise TryAgain("not a group page, its title is: " + (title.text.strip() if title else "(none)"))

    # Steam writes "October 10, 2009" for visitors from some countries,
    # the file always uses "10 October, 2009"
    day = re.sub(r"^(\w+) (\d+), (\d+)$", r"\2 \1, \3", date.text.strip())

    return [name.text.strip().split("\t", 1)[0], tag.text, day]


def get_group(i):
    """Downloads one group, waiting longer after each failed try."""
    for wait in RETRY_WAITS + [None]:
        try:
            page = session.get("https://steamcommunity.com/gid/" + str(i), timeout=30)
            return read_page(page.status_code, page.text)
        except (TryAgain, requests.RequestException) as problem:
            if wait is None:
                raise Blocked(str(problem))
            print(f"{i}: {problem}. Trying again in {wait} seconds")
            time.sleep(wait)


def line_ending():
    with open(FILE, "rb") as file:
        return "\r\n" if file.readline().endswith(b"\r\n") else "\n"


def collect():
    with open(FILE, "r", encoding='utf-8', newline="") as file:
        last = 0
        for row in csv.reader(file):
            last = row[0]

    with open(FILE, "a", newline="", encoding='utf-8') as file:
        writer = csv.writer(file, lineterminator=line_ending())
        for i in range(int(last) + 1, STOP):
            group = get_group(i)
            writer.writerow([i] + group)
            # save every group right away, so nothing is lost if the scraper is closed
            file.flush()
            print(i, group[0])
            time.sleep(DELAY)


def recheck(first, last):
    with open(FILE, "r", encoding='utf-8', newline="") as file:
        lines = file.readlines()

    found = {}
    checked = 0
    try:
        for line in lines:
            i = line.split(",", 1)[0]
            if line.rstrip("\r\n") != i + ",N/A,N/A,N/A" or not first <= int(i) <= last:
                continue
            group = get_group(i)
            checked += 1
            print(i, group[0])
            if group != NOT_FOUND:
                found[i] = group
            time.sleep(DELAY)
    finally:
        # keep what was found even if Steam blocks us halfway
        print(f"Checked {checked} groups, {len(found)} of them do exist")
        if found:
            # write a full copy first, so groups.csv is never left half written
            with open(FILE + ".tmp", "w", encoding='utf-8', newline="") as file:
                writer = csv.writer(file, lineterminator=line_ending())
                for line in lines:
                    i = line.split(",", 1)[0]
                    if i in found and line.rstrip("\r\n") == i + ",N/A,N/A,N/A":
                        writer.writerow([i] + found[i])
                    else:
                        file.write(line)
            os.replace(FILE + ".tmp", FILE)


if __name__ == "__main__":
    try:
        if len(sys.argv) == 3:
            recheck(int(sys.argv[1]), int(sys.argv[2]))
        elif len(sys.argv) == 1:
            collect()
        else:
            sys.exit(__doc__)
    except Blocked as problem:
        sys.exit(f"Stopped: {problem}. Nothing was saved for this group, so run the scraper again later.")
    except KeyboardInterrupt:
        sys.exit("Stopped.")
