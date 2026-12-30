import type { SceneText } from '../content.ts';

export const text: SceneText = {
  id: 'git-graph',
  title: 'Bàn làm việc của Git',
  hint: 'Sửa file, commit, gộp nhánh, lùi lại. Mỗi thẻ là một commit, chụp cả ba file.',
  steps: [
    { title: 'Commit là ảnh chụp', text: 'Mỗi thẻ ghi đủ ba file. Ô vàng là file đã đổi so với commit cha. File không đổi thì dùng lại nội dung cũ.', focus: ['commit'] },
    { title: 'Ba nơi chứa file', text: 'Bạn sửa ở working tree, `git add` đưa vào index, `git commit` chụp index thành thẻ mới. Trong tab Thử thay đổi, làm đủ ba bước.', focus: ['worktree', 'index'], set: { mode: 'graph' } },
    { title: 'Branch và HEAD', text: 'Branch chỉ là lá cờ cắm vào một commit. Ghim đỏ là HEAD, chỗ bạn đang đứng. Mũi tên chỉ từ commit con về cha.', focus: ['main', 'head'], set: { mode: 'graph' } },
    { title: 'Merge hay rebase', text: 'Merge tạo một commit có hai cha. Rebase chép commit sang chỗ mới với hash mới, bản cũ thành mồ côi. Thử cả hai rồi so.', focus: ['main', 'side'], set: { mode: 'graph' } },
    { title: 'Hoàn tác', text: '`revert` thêm một commit làm ngược lại. `reset --hard` dời cờ lùi và đè file đang sửa. Reflog nhớ chỗ cờ từng đứng.', focus: ['head'], set: { mode: 'graph' } },
    { title: 'Hotfix và tag', text: 'Tag ghi bản nào đang chạy. Sửa gấp thì tách nhánh từ tag đó, phát hành, rồi nhớ gộp về `main`.', focus: ['tag', 'server'], set: { mode: 'hotfix' } },
    { title: 'Tìm commit gây lỗi', text: '`git bisect` thử commit ở giữa, rồi bỏ một nửa. Bấm Một nhịp để xem khoảng tìm co lại.', focus: ['commit'], set: { mode: 'bisect' } },
  ],
  parts: [
    { id: 'worktree', name: 'Working tree (cây làm việc)', label: 'Working tree', does: 'File thật bạn đang sửa. Có cây bút là file đã sửa mà chưa add.', fact: 'Việc chưa add hay commit thì git chưa từng lưu.' },
    { id: 'index', name: 'Index (vùng staging)', label: 'Index', does: 'Bản nháp của commit kế tiếp.', fact: 'Nhờ index, bạn sửa nhiều file mà chỉ commit vài file.' },
    { id: 'commit', name: 'Commit', label: 'Commit', does: 'Ảnh chụp cả dự án, kèm cha, tác giả và lời nhắn.', fact: 'Đổi cha thì commit có hash mới.' },
    { id: 'main', name: 'Branch main', label: 'Nhánh main', does: 'Một cái tên trỏ tới commit mới nhất của nhánh chung.', fact: 'Tạo branch không chép file nào.' },
    { id: 'side', name: 'Branch phụ', label: 'Nhánh feature', does: 'Làn riêng cho việc đang làm, gộp lại khi xong.', fact: 'Đừng rebase commit người khác đã dựa vào.' },
    { id: 'head', name: 'HEAD', label: 'HEAD', does: 'Cho biết bạn đang đứng ở branch nào.', fact: 'HEAD thường trỏ tới một branch, không trỏ thẳng vào commit.' },
    { id: 'tag', name: 'Tag', label: 'Tag', does: 'Nhãn dán cố định vào một commit để biết đó là bản nào.', fact: 'Tag không tự đi theo `git push`, phải đẩy riêng.' },
    { id: 'server', name: 'Server đang phục vụ', label: 'Server', does: 'Chạy đúng bản đã phát hành, không tự theo `main`.', fact: 'Rollback đổi bản đang chạy, code trong repo vẫn còn lỗi.' },
  ],
};
