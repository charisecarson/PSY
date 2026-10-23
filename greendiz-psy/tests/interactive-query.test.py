"""Run the production SQL expressions with SQLite fixtures; this does not run WordPress/MySQL."""
import re
import sqlite3
import unittest
from pathlib import Path


SOURCE = (Path(__file__).resolve().parents[1] / "inc/interactive.php").read_text()
TEMPLATES = re.findall(r'"((?:EXISTS|NOT EXISTS|COALESCE)\b[^"\n]*)"', SOURCE)


def prepare(template, *values):
    template = re.sub(r"\{\$wpdb->(\w+)\}", lambda match: match[1], template)
    parts = template.split("%s")
    assert len(parts) == len(values) + 1
    return "".join(part + ("'" + str(values[index]).replace("'", "''") + "'" if index < len(values) else "") for index, part in enumerate(parts))


class CatalogSQL(unittest.TestCase):
    def setUp(self):
        self.assertEqual(len(TEMPLATES), 4)
        self.db = sqlite3.connect(":memory:")
        self.db.executescript("""
            CREATE TABLE posts (ID INTEGER PRIMARY KEY, post_title TEXT, post_status TEXT DEFAULT 'publish', post_password TEXT DEFAULT '');
            CREATE TABLE postmeta (meta_id INTEGER PRIMARY KEY, post_id INTEGER, meta_key TEXT, meta_value TEXT);
            CREATE TABLE terms (term_id INTEGER PRIMARY KEY, slug TEXT);
            CREATE TABLE term_taxonomy (term_taxonomy_id INTEGER PRIMARY KEY, term_id INTEGER, taxonomy TEXT);
            CREATE TABLE term_relationships (object_id INTEGER, term_taxonomy_id INTEGER);
        """)
        for post_id, title in [(1, "Z"), (2, "B"), (3, "A"), (4, "A"), (5, "C"), (6, "D"), (7, "E")]:
            self.db.execute("INSERT INTO posts (ID, post_title) VALUES (?, ?)", (post_id, title))
        for post_id, value in [(1, "3"), (2, "2"), (3, ""), (5, "0"), (6, "bad"), (7, "-1")]:
            self.meta(post_id, "interactive_details_priority", value)

    def tearDown(self):
        self.db.close()

    def meta(self, post_id, key, value):
        self.db.execute("INSERT INTO postmeta (post_id, meta_key, meta_value) VALUES (?, ?, ?)", (post_id, key, value))

    def term(self, post_id, taxonomy, slug):
        term_id = self.db.execute("INSERT INTO terms (slug) VALUES (?)", (slug,)).lastrowid
        taxonomy_id = self.db.execute("INSERT INTO term_taxonomy (term_id, taxonomy) VALUES (?, ?)", (term_id, taxonomy)).lastrowid
        self.db.execute("INSERT INTO term_relationships VALUES (?, ?)", (post_id, taxonomy_id))

    def select(self, filters=None, limit=None, offset=0):
        where = "posts.post_status = 'publish' AND posts.post_password = ''"
        for key, slug in (filters or {}).items():
            match = prepare(TEMPLATES[0], "gdpsy_i_" + key, slug)
            if key == "goal":
                empty = prepare(TEMPLATES[1], "gdpsy_i_goal")
                legacy = prepare(TEMPLATES[2], "interactive_details_goal", slug)
                match = f"({match} OR ({empty} AND {legacy}))"
            where += " AND " + match
        order = prepare(TEMPLATES[3], "interactive_details_priority") + " DESC, posts.post_title ASC, posts.ID ASC"
        sql = "SELECT posts.ID FROM posts WHERE " + where + " ORDER BY " + order
        if limit is not None:
            sql += f" LIMIT {int(limit)} OFFSET {int(offset)}"
        return [row[0] for row in self.db.execute(sql)]

    def test_priority_missing_empty_invalid_and_zero(self):
        self.assertEqual(self.select(), [1, 2, 3, 4, 6, 7, 5])

    def test_priority_only_accepts_exact_single_digit(self):
        self.meta(5, "interactive_details_priority", "0 ")
        self.meta(1, "interactive_details_priority", "03")
        self.assertEqual(self.select(), [2, 3, 4, 5, 6, 7, 1])

    def test_pagination_keeps_default_priority_records(self):
        pages = [self.select(limit=2, offset=offset) for offset in range(0, 8, 2)]
        self.assertEqual(sum(pages, []), self.select())

    def test_latest_duplicate_meta_does_not_duplicate_posts(self):
        self.meta(1, "interactive_details_priority", "0")
        self.assertEqual(self.select(), [2, 3, 4, 6, 7, 5, 1])

    def test_new_goal_overrides_legacy_and_multiselect_matches(self):
        for post_id in [1, 2]:
            self.meta(post_id, "interactive_details_goal", "pause")
        self.term(2, "gdpsy_i_goal", "reflect")
        self.meta(3, "interactive_details_goal", "reflect")
        self.term(3, "gdpsy_i_goal", "pause")
        self.term(3, "gdpsy_i_goal", "notice")
        self.assertEqual(self.select({"goal": "pause"}), [1, 3])
        self.assertEqual(self.select({"goal": "reflect"}), [2])

    def test_all_four_filters_combine_without_duplicate_rows(self):
        self.meta(1, "interactive_details_goal", "pause")
        for key, slug in [("topic", "stress"), ("type", "quiz"), ("approach", "cbt")]:
            self.term(1, "gdpsy_i_" + key, slug)
            self.term(2, "gdpsy_i_" + key, slug)
        self.term(1, "gdpsy_i_topic", "stress")
        selected = {"goal": "pause", "topic": "stress", "type": "quiz", "approach": "cbt"}
        self.assertEqual(self.select(selected), [1])
        self.assertEqual(self.select({**selected, "type": "missing"}), [])

    def test_private_records_remain_excluded(self):
        self.db.execute("UPDATE posts SET post_status = 'draft' WHERE ID = 1")
        self.db.execute("UPDATE posts SET post_password = 'protected' WHERE ID = 2")
        self.assertEqual(self.select(), [3, 4, 6, 7, 5])

    def test_quoted_term_does_not_change_query(self):
        self.assertEqual(self.select({"topic": "' OR 1=1 --"}), [])


if __name__ == "__main__":
    unittest.main()
