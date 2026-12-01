-- Rollback Migration 85: xóa bảng BlogPosts và hàm trigger kèm theo.
BEGIN;

DROP TRIGGER IF EXISTS trg_blog_posts_stamp ON public."BlogPosts";
DROP TABLE IF EXISTS public."BlogPosts";
DROP FUNCTION IF EXISTS public.blog_posts_stamp();

COMMIT;
